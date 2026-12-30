import {setupDraft,saveProfile} from "../shared/setup";
import {setupDrafts,attendancePlans} from "../drizzle/schema";
import {createClerkClient} from "@clerk/backend";
import {randomBytes} from "node:crypto";
import { sql, and, desc, eq, ne, isNotNull, getTableColumns } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { advisors, clerkStudentRecords, meetings, roster, studentAchievements } from "../drizzle/schema";
import { achievementInput, evidenceInput, evidenceLimit } from "../shared/achievements";
import { matchesPrintedSemester, semesterList } from "../shared/courses";
import {
  currentSemesterSchema,
  previousResultSchema,
  reviewedResultSchema,
  type PreviousResult,
} from "../shared/studentPortal";
import { verifiedStudentSession } from "./clerkPortal";
import { getDb } from "./db";
import { publicProcedure, router } from "./_core/trpc";
import { normalizeEvidence } from "./evidence";

const selectableAdvisor = sql`${advisors.id} in ('demo-cfgs-mohd-fadli', 'demo-cfgs-farah-nadiah', 'demo-cfgs-muhd-norizam', 'demo-cfgs-wan-nor-iffah')`;
const studentProcedure = publicProcedure.use(async ({ ctx, next }) => {
  const studentSession = await verifiedStudentSession(ctx.req);
  return next({ ctx: studentSession });
});

export const studentPortalRouter = router({
  draft:studentProcedure.query(async({ctx})=>{
    const [row]=await getDb().select().from(setupDrafts).where(eq(setupDrafts.owner,ctx.clerkUserId));
    return row?setupDraft.parse(row.data):null;
  }),
  saveDraft:studentProcedure.input(setupDraft).mutation(async({ctx,input})=>{
    const owner=ctx.clerkUserId;
    await getDb().transaction(async tx=>{
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"setup:"+owner}))`);
      const [saved]=await tx.select({period:clerkStudentRecords.period}).from(clerkStudentRecords)
        .where(and(eq(clerkStudentRecords.clerkUserId,owner),eq(clerkStudentRecords.period,"current")));
      if(saved)throw new TRPCError({code:"CONFLICT",message:"Profile already created. Reload to continue."});
      await tx.insert(setupDrafts).values({owner,data:input}).onConflictDoUpdate({target:setupDrafts.owner,set:{data:input,updatedAt:new Date()}});
    });
  }),
  achievements: studentProcedure.query(async ({ ctx }) => {
    const { clerkUserId, evidence, ...fields } = getTableColumns(studentAchievements);
    return getDb().select({ ...fields, hasEvidence: isNotNull(evidence).mapWith(Boolean) }).from(studentAchievements)
      .where(eq(clerkUserId, ctx.clerkUserId))
      .orderBy(desc(studentAchievements.date), desc(studentAchievements.id));
  }),
  addAchievement: studentProcedure.input(achievementInput.extend({ evidence: evidenceInput.optional() })).mutation(async ({ ctx, input }) => {
    const evidence = input.evidence ? await normalizeEvidence(input.evidence) : undefined;
    const [saved] = await getDb().insert(studentAchievements)
      .values({ ...input, evidence, clerkUserId: ctx.clerkUserId })
      .returning({ id: studentAchievements.id });
    return saved.id;
  }),
  achievementEvidence: studentProcedure.input(z.number().int().positive()).query(async ({ ctx, input }) => {
    const [row] = await getDb().select({ evidence: studentAchievements.evidence }).from(studentAchievements)
      .where(and(eq(studentAchievements.id, input), eq(studentAchievements.clerkUserId, ctx.clerkUserId)));
    if (!row?.evidence) throw new TRPCError({ code: "NOT_FOUND", message: "Evidence is unavailable." });
    return row.evidence;
  }),
  shareAchievement: studentProcedure.input(z.object({ id: z.number().int().positive(), shared: z.boolean() })).mutation(async ({ ctx, input }) => {
    if (input.shared) {
      const [assignment] = ctx.linkedStudentId ? await getDb().select({ id: roster.id }).from(roster)
        .innerJoin(clerkStudentRecords, eq(clerkStudentRecords.verifiedStudentId, roster.id))
        .where(and(eq(roster.id, ctx.linkedStudentId), eq(clerkStudentRecords.clerkUserId, ctx.clerkUserId), eq(clerkStudentRecords.period, "current"))) : [];
      if (!assignment) throw new TRPCError({ code: "BAD_REQUEST", message: "Save your current semester and ask the administrator to link your roster account before sharing." });
    }
    await getDb().update(studentAchievements).set({ shared: input.shared })
      .where(and(eq(studentAchievements.id, input.id), eq(studentAchievements.clerkUserId, ctx.clerkUserId)));
  }),
  deleteAchievement: studentProcedure.input(z.number().int().positive()).mutation(async ({ ctx, input }) => {
    await getDb().delete(studentAchievements).where(and(
      eq(studentAchievements.id, input),
      eq(studentAchievements.clerkUserId, ctx.clerkUserId),
    ));
  }),
  workspace: studentProcedure.query(async ({ ctx }) => {
    const rows = await getDb()
      .select()
      .from(clerkStudentRecords)
      .where(eq(clerkStudentRecords.clerkUserId, ctx.clerkUserId));
    const current = currentSemesterSchema.safeParse(
      rows.find(row => row.period === "current")?.data
    );
    const results: Record<string, PreviousResult> = {};
    for (const row of rows) {
      if (row.period === "current") continue;
      const result = previousResultSchema.safeParse(row.data);
      if (result.success) results[row.period] = result.data;
    }
    const [assignment] = ctx.linkedStudentId
      ? await getDb()
          .select({ name: advisors.name })
          .from(roster)
          .innerJoin(advisors, eq(advisors.id, roster.advisorId))
          .where(eq(roster.id, ctx.linkedStudentId))
      : [];
    const sharedActions = ctx.linkedStudentId
      ? await getDb().select({
          id: meetings.id, date: meetings.date, action: meetings.followUp,
          dueDate: meetings.dueDate, completedAt: meetings.completedAt,
        }).from(meetings)
          .innerJoin(roster, and(eq(roster.id, meetings.studentId), eq(roster.advisorId, meetings.advisorId)))
          .where(and(eq(meetings.studentId, ctx.linkedStudentId), eq(meetings.shared, true)))
      : [];
    const advisorOptions=await getDb().select({name:advisors.name}).from(advisors).where(selectableAdvisor).orderBy(advisors.name,advisors.id);
    const demoReplay = process.env.NODE_ENV === "development" && ctx.clerkUserId === process.env.LOCAL_GMAIL_TEST_USER_ID;
    return { demoReplay, advisorOptions:advisorOptions.map(a=>a.name), linked:!!ctx.linkedStudentId,autoEnroll:!!ctx.enrollmentEmail,current: current.data ?? null, results, assignedAdvisor: assignment?.name ?? null, sharedActions };
  }),
  saveCurrent: studentProcedure
    .input(saveProfile)
    .mutation(async ({ ctx, input:payload }) => {
      const {setup,...profile}=payload;
      let input=profile;
      if (ctx.linkedStudentId && ctx.linkedStudentId.toUpperCase() !== input.studentId.toUpperCase()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Enter the student ID linked to your university account.",
        });
      }
      const enroll=!!ctx.enrollmentEmail&&!ctx.linkedStudentId;
      const studentId=ctx.linkedStudentId??(enroll?input.studentId.toUpperCase():undefined);
      if(studentId)input={...input,studentId};
      await getDb().transaction(async tx => {
      if(setup){
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"setup:"+ctx.clerkUserId}))`);
        const [done]=await tx.select({period:clerkStudentRecords.period}).from(clerkStudentRecords)
          .where(and(eq(clerkStudentRecords.clerkUserId,ctx.clerkUserId),eq(clerkStudentRecords.period,"current")));
        if(done)throw new TRPCError({code:"CONFLICT",message:"Profile already created. Reload to continue."});
      }
      if(enroll){
        // Serialize retries and competing claims before checking either identity.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"account:"+ctx.clerkUserId}))`);
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"student:"+studentId}))`);
        const [own]=await tx.select({id:clerkStudentRecords.verifiedStudentId}).from(clerkStudentRecords)
          .where(and(eq(clerkStudentRecords.clerkUserId,ctx.clerkUserId),eq(clerkStudentRecords.period,"current")));
        const [other]=await tx.select({id:clerkStudentRecords.verifiedStudentId}).from(clerkStudentRecords)
          .where(and(eq(clerkStudentRecords.verifiedStudentId,studentId!),ne(clerkStudentRecords.clerkUserId,ctx.clerkUserId))).limit(1);
        const email=ctx.enrollmentEmail!;
        const mailbox=email.endsWith("@gmail.com") ? "" : email.split("@")[0].toUpperCase();
        const emailId=/^\d{8}$/.test(mailbox)?"AIU"+mailbox:/^AIU[A-Z0-9]{8}$/.test(mailbox)?mailbox:null;
        if(other||(own?.id&&own.id!==studentId)||(emailId&&emailId!==studentId))
          throw new TRPCError({code:"CONFLICT",message:"This student ID cannot be linked to your university account. Check your ID and sign-in email."});
        const [registered]=await tx.select({id:roster.id}).from(roster).where(eq(roster.id,studentId!));
        if(registered&&own?.id!==studentId&&emailId!==studentId)
          throw new TRPCError({code:"CONFLICT",message:"This ID is already registered. Sign in with its original account or use the university ID email."});
      }
      // The verified record references the roster, so establish the assignment first.
      if(studentId){
        const [existing]=await tx.select({name:advisors.name}).from(roster).innerJoin(advisors,eq(advisors.id,roster.advisorId)).where(eq(roster.id,studentId));
        if(!existing){
          const choices=await tx.select().from(advisors).where(selectableAdvisor).orderBy(advisors.name,advisors.id);
          const matches=choices.filter(a=>a.name===input.studentAdvisor);
          if(matches.length!==1)throw new TRPCError({code:"BAD_REQUEST",message:"Select an available advisor or contact the department."});
          await tx.insert(roster).values({id:studentId,name:input.fullName,advisorId:matches[0].id,keyHash:randomBytes(32).toString("hex")});
        }else if(existing.name!==input.studentAdvisor){
          input={...input,studentAdvisor:existing.name};
        }
      }
      // Acquire the current-record write lock before reading history. savePrevious
      // locks this same row, so neither workflow can commit a conflicting profile.
      // The upsert also serializes concurrent first-time profile creation.
      await tx.insert(clerkStudentRecords).values({
        clerkUserId: ctx.clerkUserId,
        period: "current",
        verifiedStudentId: studentId ?? null,
        data: input,
      }).onConflictDoUpdate({
        target: [clerkStudentRecords.clerkUserId, clerkStudentRecords.period],
        set: { data: input, verifiedStudentId: studentId ?? null, updatedAt: new Date() },
      });
      if(setup){
        for(const [period,data] of Object.entries(setup.results))
          await tx.insert(clerkStudentRecords).values({clerkUserId:ctx.clerkUserId,period,data});
        for(const data of setup.plans)
          await tx.insert(attendancePlans).values({clerkUserId:ctx.clerkUserId,semester:input.semester,intakeYear:input.intakeYear,data});
        await tx.delete(setupDrafts).where(eq(setupDrafts.owner,ctx.clerkUserId));
      }
      const savedResults = await tx.select({ period: clerkStudentRecords.period, data: clerkStudentRecords.data })
        .from(clerkStudentRecords).where(and(eq(clerkStudentRecords.clerkUserId, ctx.clerkUserId), ne(clerkStudentRecords.period, "current")));
      for (const row of savedResults) {
        const result = previousResultSchema.safeParse(row.data);
        const semester = row.period.match(/Semester ([1-9])$/)?.[1];
        if ((result.success && result.data.studentId && result.data.studentId.toUpperCase() !== input.studentId.toUpperCase()) ||
            (semester && Number(semester) >= semesterList.indexOf(input.semester) + 1)) {
          throw new TRPCError({ code: "CONFLICT", message: "Your saved results conflict with this student ID or current semester. Check your profile or ask the administrator to correct the saved results." });
        }
      }
      });
      // Commit first. A network failure leaves a reservation owned by this
      // Clerk user, so another account cannot take it and a retry is safe.
      if(enroll){
        try{
          const clerk=createClerkClient({secretKey:process.env.CLERK_SECRET_KEY});
          const user=await clerk.users.getUser(ctx.clerkUserId);
          const primary=user.emailAddresses.find(e=>e.id===user.primaryEmailAddressId);
          if(primary?.verification?.status!=="verified"||primary.emailAddress.toLowerCase()!==ctx.enrollmentEmail||
             (user.privateMetadata.studentId&&user.privateMetadata.studentId!==studentId))throw new Error();
          if(!user.privateMetadata.studentId)await clerk.users.updateUserMetadata(ctx.clerkUserId,{privateMetadata:{studentId}});
        }catch{
          throw new TRPCError({code:"SERVICE_UNAVAILABLE",message:"Your profile was saved. Sign in with the same university email and save again to finish linking Clerk."});
        }
      }
    }),
  savePrevious: studentProcedure
    .input(
      z.object({
        year: z
          .string()
          .regex(/^20\d{2}\/20\d{2}$/)
          .refine(
            year => Number(year.slice(5)) === Number(year.slice(0, 4)) + 1
          ),
        semester: z.enum(semesterList),
        result: reviewedResultSchema,
        confirmedPeriod: z.string(),
        replace: z.boolean().default(false),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const period = input.year + " " + input.semester;
      if (
        input.confirmedPeriod !== period ||
        !matchesPrintedSemester(input.semester, input.result.semester) ||
        (input.result.academicSession &&
          input.result.academicSession !== input.year)
      )
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Review the semester and academic year on the result sheet.",
        });
      await getDb().transaction(async tx => {
        const [row] = await tx
          .select()
          .from(clerkStudentRecords)
          .where(
            and(
              eq(clerkStudentRecords.clerkUserId, ctx.clerkUserId),
              eq(clerkStudentRecords.period, "current")
            )
          )
          .for("update");
        const current = currentSemesterSchema.safeParse(row?.data);
        if (
          !current.success ||
          semesterList.indexOf(input.semester) >=
            semesterList.indexOf(current.data.semester)
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Save your current semester first, then choose an earlier semester.",
          });
        if (
          input.result.studentId &&
          input.result.studentId.toUpperCase() !== current.data.studentId.toUpperCase()
        ) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "The student ID on the result sheet does not match your current semester profile. Check both before saving.",
          });
        }
        const insert = tx
          .insert(clerkStudentRecords)
          .values({ clerkUserId: ctx.clerkUserId, period, data: input.result });
        if (input.replace) {
          await insert.onConflictDoUpdate({
            target: [
              clerkStudentRecords.clerkUserId,
              clerkStudentRecords.period,
            ],
            set: { data: input.result, updatedAt: new Date() },
          });
        } else {
          const [created] = await insert.onConflictDoNothing().returning({ period: clerkStudentRecords.period });
          if (!created) throw new TRPCError({
            code: "CONFLICT",
            message: "This period already has a saved result. Reload the workspace and confirm replacement before saving.",
          });
        }
      });
    }),
});
