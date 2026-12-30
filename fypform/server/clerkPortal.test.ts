import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClerkClient, verifyToken } from "@clerk/backend";
import type { TrpcContext } from "./_core/context";
import { requireClerkAdmin, requireClerkAdvisor, verifiedStudentSession } from "./clerkPortal";

vi.mock("@clerk/backend", () => ({
  verifyToken: vi.fn(),
  createClerkClient: vi.fn(),
}));

const origin = "http://localhost:3000";
const req = { get: () => "Bearer test-session" } as unknown as TrpcContext["req"];
const getUser = vi.fn();

function account(email: string, status = "verified", privateMetadata = {}) {
  getUser.mockResolvedValue({
    id: "student-account",
    primaryEmailAddressId: "primary",
    emailAddresses: [{ id: "primary", emailAddress: email, verification: { status } }],
    privateMetadata,
  });
}

describe("student workspace access", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VITE_CLERK_PUBLISHABLE_KEY", "pk_test_example");
    vi.stubEnv("CLERK_SECRET_KEY", "test-key");
    vi.stubEnv("CLERK_PORTAL_ORIGIN", origin);
    vi.stubEnv("CLERK_ALLOW_LOCAL_STUDENT_PREVIEW", "true");
    vi.stubEnv("STUDENT_EMAIL_DOMAIN", "students.example.edu");
    vi.stubEnv("LECTURER_EMAILS", "lecturer@example.edu");
    vi.mocked(verifyToken).mockResolvedValue({
      sub: "student-account", sid: "session", azp: origin,
    } as Awaited<ReturnType<typeof verifyToken>>);
    vi.mocked(createClerkClient).mockReturnValue({
      users: { getUser },
    } as unknown as ReturnType<typeof createClerkClient>);
  });

  afterEach(() => vi.unstubAllEnvs());

  it("limits dual-role Gmail enrollment to the configured local test account", async () => {
    vi.stubEnv("LOCAL_GMAIL_TEST_USER_ID", "student-account");
    vi.stubEnv("LECTURER_EMAILS", "test@gmail.com");
    vi.stubEnv("ADMIN_EMAIL", "test@gmail.com");
    const local = {
      socket: { remoteAddress: "::1" },
      get: (key: string) => key === "Host" ? "localhost:3000" : "Bearer test-session",
    } as unknown as TrpcContext["req"];
    account("test@gmail.com", "verified", { advisorId: "aa" });
    await expect(verifiedStudentSession(local)).resolves.toMatchObject({ enrollmentEmail: "test@gmail.com" });
    await expect(requireClerkAdvisor(local)).resolves.toBe("aa");
    await expect(verifiedStudentSession(req)).rejects.toMatchObject({ code: "FORBIDDEN" });
    vi.stubEnv("NODE_ENV", "production");
    await expect(verifiedStudentSession(local)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("only permits configured verified administrators", async () => {
    vi.stubEnv("ADMIN_EMAIL", " admin@example.edu ");
    account("ADMIN@example.edu");
    await expect(requireClerkAdmin(req)).resolves.toBeUndefined();
    account("lecturer@example.edu");
    await expect(requireClerkAdmin(req)).rejects.toMatchObject({ code: "FORBIDDEN" });
    account("admin@example.edu", "unverified");
    await expect(requireClerkAdmin(req)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects multiple addresses as an admin configuration", async () => {
    vi.stubEnv("ADMIN_EMAIL", "admin@example.edu,other@example.edu");
    account("admin@example.edu");
    await expect(requireClerkAdmin(req)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });

  it("requires both lecturer eligibility and a trusted advisor roster ID", async () => {
    account("lecturer@example.edu");
    await expect(requireClerkAdvisor(req)).rejects.toMatchObject({ code: "FORBIDDEN" });
    account("lecturer@example.edu", "verified", { advisorId: "ADV-01" });
    await expect(requireClerkAdvisor(req)).resolves.toBe("ADV-01");
    account("student@students.example.edu", "verified", { advisorId: "ADV-01" });
    await expect(requireClerkAdvisor(req)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("admits a verified student without a roster link", async () => {
    account("Student@students.example.edu");
    await expect(verifiedStudentSession(req)).resolves.toMatchObject({
      clerkUserId: "student-account",
    });
  });

  it.each([
    ["student@students.example.edu.attacker.example", "verified"],
    ["student@students.example.edu", "unverified"],
    ["lecturer@example.edu", "verified"],
  ])("denies ineligible email %s with status %s", async (email, status) => {
    account(email, status);
    await expect(verifiedStudentSession(req)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("requires explicit opt-in to local preview when the domain is missing", async () => {
    vi.stubEnv("STUDENT_EMAIL_DOMAIN", "");
    vi.stubEnv("CLERK_ALLOW_LOCAL_STUDENT_PREVIEW", "false");
    await expect(verifiedStudentSession(req)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });

  it("preserves verified roster links in local preview without trusting typed IDs",async()=>{
    vi.stubEnv("STUDENT_EMAIL_DOMAIN","");
    const local={get:(name:string)=>name==="Host"?"localhost:3000":"Bearer test-session",socket:{remoteAddress:"127.0.0.1"}} as unknown as TrpcContext["req"];
    account("student@example.edu","verified",{studentId:"AIU00000001"});
    expect((await verifiedStudentSession(local)).linkedStudentId).toBe("AIU00000001");
    account("student@example.edu");
    expect((await verifiedStudentSession(local)).linkedStudentId).toBeUndefined();
    account("lecturer@example.edu");
    await expect(verifiedStudentSession(local)).rejects.toMatchObject({code:"FORBIDDEN"});
  });
  it("allows the local preview route in a locally served build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STUDENT_EMAIL_DOMAIN", "");
    const local = {
      get: (name: string) => name === "Host" ? "localhost:3000" : undefined,
      socket: { remoteAddress: "127.0.0.1" },
    } as unknown as TrpcContext["req"];
    await expect(verifiedStudentSession(local)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Sign in to continue.",
    });
    local.socket.remoteAddress = "192.0.2.10";
    await expect(verifiedStudentSession(local)).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });
  });
});
