import { createClerkClient, verifyToken } from "@clerk/backend";
import { createPublicKey } from "node:crypto";
import { cfgsAdvisors } from "../shared/cfgs";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { advisors, roster } from "../drizzle/schema";
import { getDb } from "./db";
import type { TrpcContext } from "./_core/context";

type SigningKey = { kid: string; kty: "RSA"; n: string; e: string };
let developmentKeys:
  | { issuer: string; expires: number; keys: SigningKey[] }
  | undefined;

export async function verifiedStudentSession(req: TrpcContext["req"]) {
  // Permit the local Clerk development app to test student records without a roster.
  const key = process.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
  const port = process.env.PORT || "3000";
  const origin = process.env.CLERK_PORTAL_ORIGIN || "http://localhost:" + port;
  const loopback = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];
  const localPreview =
    process.env.CLERK_ALLOW_LOCAL_STUDENT_PREVIEW === "true" &&
    !process.env.STUDENT_EMAIL_DOMAIN?.trim() &&
    key?.startsWith("pk_test_") &&
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin) &&
    loopback.includes(req.socket?.remoteAddress ?? "") &&
    req.get("Host") === new URL(origin).host;
  if (!key || !localPreview) {
    const account = await verifiedPortalAccount(req, true);
    if (account.role !== "student")
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "This workspace is for student accounts.",
      });
    return {
      clerkUserId: account.clerkUserId,
      enrollmentEmail:account.email,
      linkedStudentId: typeof account.studentId === "string" ? account.studentId : undefined,
    };
  }

  // A preview may use an existing server-managed roster link, never an ID typed into the form.
  if(process.env.CLERK_SECRET_KEY?.trim() && process.env.CLERK_PORTAL_ORIGIN){
    const {email,user}=await verifiedClerkEmail(req);
    if(includesEmail(process.env.LECTURER_EMAILS,email)||configuredAdminEmail()===email)
      throw new TRPCError({code:"FORBIDDEN",message:"Use a student account."});
    const id=user.privateMetadata.studentId;
    return {clerkUserId:user.id,linkedStudentId:typeof id==="string"&&id.trim()?id.trim():undefined};
  }
  const token = req.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || token.length > 8192)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Sign in to continue.",
    });

  try {
    // The issuer is derived from this project's publishable key, never the token.
    const domain = Buffer.from(
      key.slice("pk_test_".length),
      "base64url"
    ).toString();
    if (!/^[a-z0-9-]+\.clerk\.accounts\.dev\$$/i.test(domain))
      throw new Error("Invalid Clerk instance");
    const issuer = "https://" + domain.slice(0, -1);
    const [header] = token.split(".");
    const { kid, alg } = JSON.parse(
      Buffer.from(header, "base64url").toString()
    );
    if (typeof kid !== "string" || alg !== "RS256")
      throw new Error("Invalid token header");
    if (
      developmentKeys?.issuer !== issuer ||
      developmentKeys.expires <= Date.now()
    ) {
      const response = await fetch(issuer + "/.well-known/jwks.json", {
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error("Clerk keys unavailable");
      const { keys } = (await response.json()) as { keys: SigningKey[] };
      developmentKeys = { issuer, keys, expires: Date.now() + 5 * 60_000 };
    }
    const jwk = developmentKeys.keys.find(
      key => key.kid === kid && key.kty === "RSA"
    );
    if (!jwk) throw new Error("Unknown signing key");
    const jwtKey = createPublicKey({ key: jwk, format: "jwk" })
      .export({ format: "pem", type: "spki" })
      .toString();
    const claims = await verifyToken(token, {
      jwtKey,
      issuer,
      authorizedParties: [origin],
    });
    if (
      claims.iss !== issuer ||
      claims.azp !== origin ||
      !claims.sub ||
      !claims.sid ||
      claims.sts === "pending"
    ) {
      throw new Error("Invalid Clerk session");
    }
    return { clerkUserId: claims.sub, linkedStudentId: undefined };
  } catch {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message:
        "Your Clerk session could not be verified. Sign out and sign in again.",
    });
  }
}

async function verifiedClerkEmail(req: TrpcContext["req"]) {
  const secretKey = process.env.CLERK_SECRET_KEY;
  const origin = process.env.CLERK_PORTAL_ORIGIN;
  if (!secretKey || !origin) {
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message:
        "Clerk account verification is not configured for this workspace.",
    });
  }
  const token = req.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Sign in to continue.",
    });
  const claims = await verifyToken(token, {
    secretKey,
    authorizedParties: [origin],
  }).catch(() => null);
  if (
    !claims?.sub ||
    !claims.sid ||
    claims.azp !== origin ||
    claims.sts === "pending"
  ) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message:
        "Your sign-in session could not be verified. Sign out and sign in again.",
    });
  }
  const user = await createClerkClient({ secretKey }).users.getUser(claims.sub);
  const primary = user.emailAddresses.find(
    address => address.id === user.primaryEmailAddressId
  );
  const email = primary?.emailAddress.toLowerCase();
  if (!email || primary?.verification?.status !== "verified") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Verify your primary email address to continue.",
    });
  }
  return { email, user };
}

function includesEmail(list: string | undefined, email: string) {
  return (list ?? "")
    .split(",")
    .some(value => value.trim().toLowerCase() === email);
}

function configuredAdminEmail() {
  const email = (process.env.ADMIN_EMAIL ?? process.env.ADMIN_EMAILS)?.trim().toLowerCase();
  return email && /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(email) ? email : undefined;
}

export async function requireClerkAdmin(req: TrpcContext["req"]) {
  const { email } = await verifiedClerkEmail(req);
  const adminEmail = configuredAdminEmail();
  if (!adminEmail) {
    throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Configure exactly one admin email to enable this workspace." });
  }
  if (adminEmail !== email) {
    throw new TRPCError({ code: "FORBIDDEN", message: "This email is not authorized for admin access." });
  }
}

export const demoAdvisorRequests = new WeakSet<TrpcContext["req"]>();
export async function requireClerkAdvisor(req: TrpcContext["req"]) {
  const { email, user } = await verifiedClerkEmail(req);
  const advisorId = user.privateMetadata.advisorId;
  if (!includesEmail(process.env.LECTURER_EMAILS, email)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "This Clerk account is not approved for the advisor portal. Sign in with your authorized advisor email." });
  }
  if (typeof advisorId !== "string" || !advisorId.trim()) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Your advisor email is approved, but your Clerk account needs a roster assignment." });
  }
  const selected = req.get("X-CFGS-Advisor");
  if (localDemo(req,user.id,email)) demoAdvisorRequests.add(req);
  if (selected && selected !== advisorId && demoAdvisorRequests.has(req) &&
      cfgsAdvisors.some(row=>row.id===selected)) {
    const assigned = await getDb().select({id:roster.id}).from(roster).where(eq(roster.advisorId,selected));
    if (assigned.some(row=>!/^AIUCFGS0\d{3}$/.test(row.id)))
      throw new TRPCError({code:"FORBIDDEN",message:"This roster contains non-demo students."});
    return selected;
  }
  return advisorId.trim();
}

export async function verifiedPortalAccount(req: TrpcContext["req"], studentWorkspace = false) {
  const domain = process.env.STUDENT_EMAIL_DOMAIN?.trim().toLowerCase();
  if (!domain) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "The student email domain is not configured." });
  const { email, user } = await verifiedClerkEmail(req);
  const localTest = studentWorkspace && localDemo(req,user.id,email);
  if (!localTest && (includesEmail(process.env.LECTURER_EMAILS, email) || configuredAdminEmail() === email))
    return { role: "lecturer" as const, clerkUserId: user.id };
  if (!localTest && email.split("@").at(-1) !== domain) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Student access requires a verified university student email.",
    });
  }
  return {
    role: "student" as const,
    clerkUserId: user.id,
    email, studentId: user.privateMetadata.studentId,
  };
}

function localDemo(req: TrpcContext["req"], id:string, email:string) {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.VITE_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_") &&
    !!id && process.env.LOCAL_GMAIL_TEST_USER_ID === id &&
    email.endsWith("@gmail.com") &&
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket?.remoteAddress ?? "") &&
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.CLERK_PORTAL_ORIGIN ?? "") &&
    "http://" + req.get("Host") === process.env.CLERK_PORTAL_ORIGIN
  );
}

export async function clerkPortalIdentity(req: TrpcContext["req"]) {
  const account = await verifiedPortalAccount(req);
  if (account.role === "lecturer") return account;
  const studentId = account.studentId;
  if (typeof studentId !== "string") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message:
        "Your student email is verified. Ask the administrator to link your student ID to finish enrollment.",
    });
  }
  const [profile] = await getDb()
    .select({
      studentId: roster.id,
      fullName: roster.name,
      studentAdvisor: advisors.name,
    })
    .from(roster)
    .innerJoin(advisors, eq(advisors.id, roster.advisorId))
    .where(eq(roster.id, studentId));
  if (!profile)
    throw new TRPCError({
      code: "FORBIDDEN",
      message:
        "Your account is linked to a student ID that is missing from the roster.",
    });
  return { role: "student" as const, profile };
}
