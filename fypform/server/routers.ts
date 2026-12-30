import {consultationsRouter} from "./consultations";
import { progressRouter } from "./progress";
import { studentPortalRouter } from "./studentPortal";
import { randomBytes } from "node:crypto";
import { createClerkClient } from "@clerk/backend";
import { clerkPortalIdentity, requireClerkAdmin } from "./clerkPortal";
import { and, count, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { advisors, clerkStudentRecords, meetings, roster } from "../drizzle/schema";
import { currentSemesterSchema, previousResultSchema, reviewedResultSchema } from "../shared/studentPortal";
import { getDb } from "./db";
import { digest } from "./advising";
import { accessKey, advisingRouter, studentProfile } from "./advising";
import { z } from "zod";
import {
  grades,
  courseList,
  isValidIntake,
  semesterList,
  matchesPrintedSemester,
  schoolList,
} from "../shared/courses";
import { publicProcedure, router } from "./_core/trpc";
import {
  createAttendanceSubmission,
  getAllSubmissions,
  deleteSubmission,
  deleteAllSubmissions,
} from "./db";
import { TRPCError } from "@trpc/server";

const gpaField = z.number().finite().min(0).max(4);

const adminProcedure = publicProcedure.use(async ({ ctx, next }) => {
  await requireClerkAdmin(ctx.req);
  return next();
});

export const appRouter = router({
  consultations: consultationsRouter,
  progress: progressRouter,
  advising: advisingRouter,
  studentPortal: studentPortalRouter,
  studentSurvey: router({
    account: publicProcedure.mutation(({ ctx }) => clerkPortalIdentity(ctx.req)),
    submit: publicProcedure
      .input(
        z
          .object({
            key: accessKey.optional(),
            previousGrades: z
              .array(
                z.object({
                  semester: z.enum(semesterList),
                  courseCode: z
                    .string()
                    .refine(code => courseList.some(c => c.code === code)),
                  grade: z.enum(grades),
                })
              )
              .max(48),
            fullName: z
              .string()
              .trim()
              .min(1, "Enter your full name.")
              .max(150),
            studentAdvisor: z
              .string()
              .trim()
              .min(1, "Enter your student advisor’s name.")
              .max(150),
            studentId: z
              .string()
              .trim()
              .min(1, "Enter your student ID.")
              .max(11)
              .regex(
                /^[Aa][Ii][Uu].{8}$/,
                "Student ID must be 11 characters starting with AIU"
              ),
            intakeYear: z.string().refine(isValidIntake, "Select a valid intake."),
            semester: z.enum(semesterList),
            school: z.string().trim().min(1, "Select your school.").max(150),
            programme: z.string().trim().min(1, "Select your programme.").max(150),
            courseAttendance: z
              .array(
                z.object({
                  courseCode: z.string().min(1),
                  courseName: z.string().min(1),
                  grade: z.enum(grades).optional(),
                  attendancePercentage: z.number().finite().min(0).max(100).nullable(),
                })
              )
              .min(1, "Add at least one course.")
              .max(10),
            gpa: gpaField.nullable(),
            cgpa: gpaField.nullable(),
          })
          .refine(
            input =>
              new Set(input.courseAttendance.map(course => course.courseCode))
                .size === input.courseAttendance.length,
            { message: "Select each course only once." }
          )
          .refine(
            input =>
              input.courseAttendance.every(entry =>
                courseList.some(
                  course =>
                    course.code === entry.courseCode &&
                    course.name === entry.courseName
                )
              ),
            { message: "Select courses from the course list." }
          )
      )
      .mutation(async ({ input, ctx }) => {
        const account = input.key ? null : await clerkPortalIdentity(ctx.req);
        if (account?.role === "lecturer") throw new TRPCError({ code: "FORBIDDEN", message: "Lecturer accounts cannot submit student records." });
        const profile = account?.profile ?? await studentProfile(input.key!);
        if (
          profile.studentId !== input.studentId ||
          input.previousGrades.some(
            r =>
              semesterList.indexOf(r.semester) >=
              semesterList.indexOf(input.semester)
          ) ||
          new Set(input.previousGrades.map(r => r.semester + r.courseCode))
            .size !== input.previousGrades.length
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Check the student and previous semester entries.",
          });
        try {
          await createAttendanceSubmission({
            verifiedStudentId: profile.studentId,
            previousGrades: input.previousGrades,
            fullName: profile.fullName,
            studentId: profile.studentId,
            studentAdvisor: profile.studentAdvisor,
            intakeYear: input.intakeYear,
            semester: input.semester,
            school: input.school,
            programme: input.programme,
            courseAttendance: input.courseAttendance,
            gpa: input.gpa === null ? null : String(input.gpa),
            cgpa: input.cgpa === null ? null : String(input.cgpa),
          });
          return { success: true } as const;
        } catch (error) {
          console.error("[Student survey] Failed to save response:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Unable to save your response.",
          });
        }
      }),
  }),

  admin: router({
    overview: adminProcedure.query(async () => {
      const db = getDb();
      const [studentCount, advisorCount, currentCount, resultCount, unlinkedCount, followUpCount] =
        await Promise.all([
          db.select({ total: count() }).from(roster),
          db.select({ total: count() }).from(advisors),
          db.select({ total: count() }).from(clerkStudentRecords).where(eq(clerkStudentRecords.period, "current")),
          db.select({ total: count() }).from(clerkStudentRecords).where(ne(clerkStudentRecords.period, "current")),
          db.select({ total: count() }).from(clerkStudentRecords).where(and(eq(clerkStudentRecords.period, "current"), isNull(clerkStudentRecords.verifiedStudentId))),
          db.select({ total: count() }).from(meetings).where(and(ne(meetings.followUp, ""), isNull(meetings.completedAt))),
        ]);
      return {
        roster: studentCount[0].total, advisors: advisorCount[0].total, current: currentCount[0].total,
        results: resultCount[0].total, unlinked: unlinkedCount[0].total, openFollowUps: followUpCount[0].total,
      };
    }),
    portalRecords: adminProcedure.query(async () => {
      const rows = await getDb().select().from(clerkStudentRecords).orderBy(clerkStudentRecords.period, clerkStudentRecords.updatedAt);
      const resultsByAccount = new Map<string, { period: string; data: z.infer<typeof previousResultSchema> }[]>();
      for (const row of rows) {
        if (row.period === "current") continue;
        const parsed = previousResultSchema.safeParse(row.data);
        if (!parsed.success) continue;
        const results = resultsByAccount.get(row.clerkUserId) ?? [];
        results.push({ period: row.period, data: parsed.data });
        resultsByAccount.set(row.clerkUserId, results);
      }
      return rows.filter(row => row.period === "current").flatMap(row => {
        const current = currentSemesterSchema.safeParse(row.data);
        if (!current.success) return [];
        return [{
          id: row.clerkUserId, current: current.data, linked: !!row.verifiedStudentId, updatedAt: row.updatedAt,
          results: resultsByAccount.get(row.clerkUserId) ?? [],
        }];
      });
    }),
    updatePortalRecord: adminProcedure
      .input(z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("current"), clerkUserId: z.string().min(1), data: currentSemesterSchema }),
        z.object({ kind: z.literal("previous"), clerkUserId: z.string().min(1), period: z.string().regex(/^20\d{2}\/20\d{2} Semester [1-9]$/), data: reviewedResultSchema }),
      ]))
      .mutation(async ({ input }) => getDb().transaction(async tx => {
        const period = input.kind === "current" ? "current" : input.period;
        if (input.kind === "current") {
          const [row] = await tx.select({ verifiedStudentId: clerkStudentRecords.verifiedStudentId })
            .from(clerkStudentRecords)
            .where(and(eq(clerkStudentRecords.clerkUserId, input.clerkUserId), eq(clerkStudentRecords.period, "current"))).for("update");
          if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Student record no longer exists." });
          if (row.verifiedStudentId && row.verifiedStudentId.toUpperCase() !== input.data.studentId.toUpperCase())
            throw new TRPCError({ code: "BAD_REQUEST", message: "Student ID must match the linked roster record." });
          const results = await tx.select({ period: clerkStudentRecords.period, data: clerkStudentRecords.data })
            .from(clerkStudentRecords).where(and(eq(clerkStudentRecords.clerkUserId, input.clerkUserId), ne(clerkStudentRecords.period, "current")));
          for (const result of results) {
            const parsed = previousResultSchema.safeParse(result.data);
            const semester = result.period.match(/Semester ([1-9])$/)?.[1];
            if ((parsed.success && parsed.data.studentId && parsed.data.studentId.toUpperCase() !== input.data.studentId.toUpperCase()) ||
                (semester && Number(semester) >= semesterList.indexOf(input.data.semester) + 1))
              throw new TRPCError({ code: "CONFLICT", message: "This change conflicts with saved result sheets. Correct those results before changing the student ID or current semester." });
          }
        } else {
          const [, academicYear, academicEndYear, semesterNumber] = input.period.match(/^(20\d{2})\/(20\d{2}) Semester ([1-9])$/) ?? [];
          if (!academicYear || Number(academicEndYear) !== Number(academicYear) + 1 ||
              !matchesPrintedSemester(semesterList[Number(semesterNumber) - 1], input.data.semester) ||
              (input.data.academicSession && input.data.academicSession !== `${academicYear}/${academicEndYear}`)) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "The result sheet semester and academic session must match its saved period." });
          }
          const [currentRow] = await tx.select({ data: clerkStudentRecords.data })
            .from(clerkStudentRecords)
            .where(and(eq(clerkStudentRecords.clerkUserId, input.clerkUserId), eq(clerkStudentRecords.period, "current"))).for("update");
          const current = currentSemesterSchema.safeParse(currentRow?.data);
          if (!current.success || Number(semesterNumber) >= semesterList.indexOf(current.data.semester) + 1 ||
              (input.data.studentId && input.data.studentId.toUpperCase() !== current.data.studentId.toUpperCase())) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "The earlier result must match this student’s current profile and an earlier semester." });
          }
        }
        const updated = await tx.update(clerkStudentRecords)
          .set({ data: input.data, updatedAt: new Date() })
          .where(and(eq(clerkStudentRecords.clerkUserId, input.clerkUserId), eq(clerkStudentRecords.period, period)))
          .returning({ period: clerkStudentRecords.period });
        if (!updated.length) throw new TRPCError({ code: "NOT_FOUND", message: "Student record no longer exists." });
        return { success: true } as const;
      })),
    deletePortalRecord: adminProcedure
      .input(z.object({ clerkUserId: z.string().min(1), period: z.string().min(1).max(40) }))
      .mutation(async ({ input }) => getDb().transaction(async tx => {
        if (input.period === "current") {
          const [current] = await tx.select({ period: clerkStudentRecords.period }).from(clerkStudentRecords)
            .where(and(eq(clerkStudentRecords.clerkUserId, input.clerkUserId), eq(clerkStudentRecords.period, "current"))).for("update");
          if (!current) throw new TRPCError({ code: "NOT_FOUND", message: "Student record no longer exists." });
          const results = await tx.select({ period: clerkStudentRecords.period }).from(clerkStudentRecords)
            .where(and(eq(clerkStudentRecords.clerkUserId, input.clerkUserId), ne(clerkStudentRecords.period, "current"))).limit(1);
          if (results.length) throw new TRPCError({ code: "CONFLICT", message: "Delete the previous result sheets first, then delete the current profile. This keeps saved results accessible." });
        }
        const deleted = await tx.delete(clerkStudentRecords)
          .where(and(eq(clerkStudentRecords.clerkUserId, input.clerkUserId), eq(clerkStudentRecords.period, input.period)))
          .returning({ period: clerkStudentRecords.period });
        if (!deleted.length) throw new TRPCError({ code: "NOT_FOUND", message: "Student record no longer exists." });
        return { success: true } as const;
      })),
    followUps: adminProcedure.query(async () => getDb()
      .select({ id: meetings.id, studentName: roster.name, advisorName: advisors.name,
        date: meetings.date, dueDate: meetings.dueDate, completedAt: meetings.completedAt, shared: meetings.shared })
      .from(meetings).innerJoin(roster, eq(roster.id, meetings.studentId))
      .innerJoin(advisors, eq(advisors.id, meetings.advisorId))
      .where(ne(meetings.followUp, "")).orderBy(meetings.dueDate, meetings.date)),
    directory: adminProcedure
      .query(async ({ ctx }) => {
        if (ctx.req.method !== "POST")
          throw new TRPCError({ code: "METHOD_NOT_SUPPORTED" });
        return {
          advisors: await getDb()
            .select({ id: advisors.id, name: advisors.name })
            .from(advisors)
            .orderBy(advisors.name),
          students: await getDb()
            .select({
              id: roster.id,
              name: roster.name,
              advisorId: roster.advisorId,
            })
            .from(roster)
            .orderBy(roster.name),
          linkedStudents: await getDb().selectDistinct({ id: clerkStudentRecords.verifiedStudentId })
            .from(clerkStudentRecords).where(and(eq(clerkStudentRecords.period, "current"), isNotNull(clerkStudentRecords.verifiedStudentId))),
        };
      }),
    enroll: adminProcedure
      .input(
        z.object({
          role: z.enum(["advisor", "student"]),
          id: z.string().trim().min(1).max(80),
          name: z.string().trim().min(1).max(150),
          advisorId: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const key = randomBytes(32).toString("hex");
        const values = {
          id: input.id.toUpperCase(),
          name: input.name,
          keyHash: digest(key),
        };
        if (input.role === "advisor") {
          const created = await getDb().insert(advisors).values(values).onConflictDoNothing().returning({ id: advisors.id });
          if (!created.length) throw new TRPCError({ code: "CONFLICT", message: "This advisor ID is already enrolled." });
        }
        else {
          if (!/^AIU[A-Z0-9]{8}$/.test(values.id) || !input.advisorId)
            throw new TRPCError({
              code: "BAD_REQUEST",
                message: "Student ID must contain AIU followed by 8 letters or digits. Select an assigned advisor.",
            });
          const existing = await getDb().select({id:roster.id}).from(roster).where(eq(roster.id,values.id));
          if (existing.length) throw new TRPCError({code:"CONFLICT",message:"This student ID is already enrolled."});
          const [advisor] = await getDb().select({ id: advisors.id }).from(advisors).where(eq(advisors.id, input.advisorId));
          if (!advisor) throw new TRPCError({ code: "BAD_REQUEST", message: "Select an existing advisor." });
          await getDb()
            .insert(roster)
            .values({ ...values, advisorId: input.advisorId });
        }
        return { success: true } as const;
      }),
    linkAccount: adminProcedure
      .input(z.object({
        role: z.enum(["student", "advisor"]),
        id: z.string().trim().min(1).max(80),
        email: z.email().trim().toLowerCase(),
      }))
      .mutation(async ({ input }) => {
        const db = getDb();
        const table = input.role === "advisor" ? advisors : roster;
        const [entry] = await db.select({ id: table.id }).from(table).where(eq(table.id, input.id));
        if (!entry) throw new TRPCError({ code: "NOT_FOUND", message: "Select an existing roster entry." });
        const domain = process.env.STUDENT_EMAIL_DOMAIN?.trim().toLowerCase();
        const permitted = input.role === "advisor"
          ? (process.env.LECTURER_EMAILS ?? "").split(",").some(email => email.trim().toLowerCase() === input.email)
          : !domain || input.email.split("@").at(-1) === domain;
        if (!permitted) throw new TRPCError({ code: "FORBIDDEN", message: "This email does not match the configured access rules for that role." });
        const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
        const { data } = await clerk.users.getUserList({ emailAddress: [input.email], limit: 2 });
        const [user] = data;
        const verified = user?.emailAddresses.some(email =>
          email.id === user.primaryEmailAddressId && email.emailAddress.toLowerCase() === input.email
          && email.verification?.status === "verified");
        if (data.length !== 1 || !verified) {
          throw new TRPCError({ code: "NOT_FOUND", message: "No single Clerk account with this verified primary email was found." });
        }
        const field = input.role === "advisor" ? "advisorId" : "studentId";
        const existing = user.privateMetadata[field];
        if (existing && existing !== entry.id) {
          throw new TRPCError({ code: "CONFLICT", message: "This Clerk account already has a different roster link." });
        }
        if (input.role === "student") {
          const [record] = await db.select({ data: clerkStudentRecords.data, linkedId: clerkStudentRecords.verifiedStudentId })
            .from(clerkStudentRecords)
            .where(and(eq(clerkStudentRecords.clerkUserId, user.id), eq(clerkStudentRecords.period, "current")));
          const current = currentSemesterSchema.safeParse(record?.data);
          if ((record?.linkedId && record.linkedId !== entry.id) ||
              (record && (!current.success || current.data.studentId.toUpperCase() !== entry.id.toUpperCase()))) {
            throw new TRPCError({ code: "CONFLICT", message: "The student ID on the saved current record does not match this roster entry." });
          }
        }
        if (existing !== entry.id) {
          await clerk.users.updateUserMetadata(user.id, { privateMetadata: { [field]: entry.id } });
        }
        if (input.role === "student") {
          await db.update(clerkStudentRecords).set({ verifiedStudentId: entry.id })
            .where(and(eq(clerkStudentRecords.clerkUserId, user.id), eq(clerkStudentRecords.period, "current"),
              isNull(clerkStudentRecords.verifiedStudentId),
              sql`upper(${clerkStudentRecords.data}->>'studentId') = upper(${entry.id})`));
        }
        return { success: true } as const;
      }),
    assign: adminProcedure
      .input(
        z.object({
          studentId: z.string(),
          advisorId: z.string(),
        })
      )
      .mutation(async ({ input }) => {
        const [advisor] = await getDb().select({ id: advisors.id }).from(advisors).where(eq(advisors.id, input.advisorId));
        if (!advisor) throw new TRPCError({ code: "BAD_REQUEST", message: "Select an existing advisor." });
        const changed = await getDb()
          .update(roster)
          .set({ advisorId: input.advisorId })
          .where(eq(roster.id, input.studentId))
          .returning({ id: roster.id });
        if (!changed.length) throw new TRPCError({ code: "NOT_FOUND" });
      }),
    analytics: adminProcedure.query(async () => {
      const db = getDb();

      // Roster counts
      const [rosterRow] = await db.select({ total: count() }).from(roster);
      const [advisorRow] = await db.select({ total: count() }).from(advisors);

      // Students per advisor
      const perAdvisor = await db
        .select({ advisorName: advisors.name, studentCount: count(roster.id) })
        .from(advisors)
        .leftJoin(roster, eq(roster.advisorId, advisors.id))
        .groupBy(advisors.id, advisors.name)
        .orderBy(advisors.name);

      // Attendance submissions by semester
      const { attendanceSubmissions: att } = await import("../drizzle/schema");
      const bySemester = await db
        .select({ semester: att.semester, total: count() })
        .from(att)
        .groupBy(att.semester);

      // GPA distribution buckets from submissions
      const gpaRows = await db
        .select({ gpa: att.gpa })
        .from(att)
        .where(isNotNull(att.gpa));

      const gpaBuckets = { "0.0–1.0": 0, "1.0–2.0": 0, "2.0–3.0": 0, "3.0–4.0": 0 };
      for (const row of gpaRows) {
        const g = Number(row.gpa);
        if (g < 1.0) gpaBuckets["0.0–1.0"]++;
        else if (g < 2.0) gpaBuckets["1.0–2.0"]++;
        else if (g < 3.0) gpaBuckets["2.0–3.0"]++;
        else gpaBuckets["3.0–4.0"]++;
      }

      // Attendance rate buckets
      const attRows = await db.select({ courseAttendance: att.courseAttendance }).from(att);
      const attBuckets = { "< 60%": 0, "60–79%": 0, "80–89%": 0, "90–100%": 0 };
      let totalCourses = 0;
      for (const row of attRows) {
        for (const c of (row.courseAttendance as { attendancePercentage: number | null }[])) {
          if (c.attendancePercentage == null) continue;
          totalCourses++;
          const p = c.attendancePercentage;
          if (p < 60) attBuckets["< 60%"]++;
          else if (p < 80) attBuckets["60–79%"]++;
          else if (p < 90) attBuckets["80–89%"]++;
          else attBuckets["90–100%"]++;
        }
      }

      // Meetings & follow-ups
      const [meetingRow] = await db.select({ total: count() }).from(meetings);
      const [openRow] = await db.select({ total: count() }).from(meetings)
        .where(and(ne(meetings.followUp, ""), isNull(meetings.completedAt)));
      const [doneRow] = await db.select({ total: count() }).from(meetings)
        .where(and(ne(meetings.followUp, ""), isNotNull(meetings.completedAt)));

      return {
        totals: {
          students: rosterRow.total,
          advisors: advisorRow.total,
          meetings: meetingRow.total,
          openFollowUps: openRow.total,
          completedFollowUps: doneRow.total,
        },
        perAdvisor: perAdvisor.map(r => ({ name: r.advisorName, students: Number(r.studentCount) })),
        bySemester: bySemester.map(r => ({ semester: r.semester ?? "Unknown", count: Number(r.total) })),
        gpaBuckets: Object.entries(gpaBuckets).map(([range, count]) => ({ range, count })),
        attBuckets: Object.entries(attBuckets).map(([range, count]) => ({
          range, count, pct: totalCourses ? Math.round(count / totalCourses * 100) : 0,
        })),
      };
    }),

    getSubmissions: adminProcedure
      .query(async ({ ctx }) => {
        if (ctx.req.method !== "POST")
          throw new TRPCError({ code: "METHOD_NOT_SUPPORTED" });
        return getAllSubmissions();
      }),

    deleteSubmission: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteSubmission(input.id);
        return { success: true } as const;
      }),

    deleteAll: adminProcedure
      .mutation(async () => {
        await deleteAllSubmissions();
        return { success: true } as const;
      }),
  }),
});

export type AppRouter = typeof appRouter;
