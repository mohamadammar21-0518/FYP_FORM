import { createHash } from "node:crypto";
import { and, eq, desc, isNotNull, isNull, ne, count, getTableColumns } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  advisors,
  roster,
  attendanceSubmissions,
  meetings,
  clerkStudentRecords,
  studentAchievements,
} from "../drizzle/schema";
import { currentSemesterSchema, previousResultSchema } from "../shared/studentPortal";
import { getDb } from "./db";
import { publicProcedure, router } from "./_core/trpc";
import { requireClerkAdvisor } from "./clerkPortal";

export const accessKey = z.string().regex(/^[a-f0-9]{64}$/);
export const digest = (key: string) =>
  createHash("sha256").update(key).digest("hex");
const denied = () =>
  new TRPCError({
    code: "UNAUTHORIZED",
    message: "Check your access key and try again.",
  });
export async function studentProfile(key: string) {
  const [row] = await getDb()
    .select({
      studentId: roster.id,
      fullName: roster.name,
      studentAdvisor: advisors.name,
    })
    .from(roster)
    .innerJoin(advisors, eq(advisors.id, roster.advisorId))
    .where(eq(roster.keyHash, digest(key)));
  if (!row) throw denied();
  return row;
}
const advisorProcedure = publicProcedure.use(async ({ ctx, next }) => {
  const advisorId = await requireClerkAdvisor(ctx.req);
  const [row] = await getDb()
    .select({ id: advisors.id, name: advisors.name, displayName: advisors.displayName })
    .from(advisors)
    .where(eq(advisors.id, advisorId));
  if (!row) throw new TRPCError({
    code: "FORBIDDEN",
    message: "Your advisor roster assignment could not be found.",
  });
  return next({ ctx: { advisor: row } });
});
export const advisingRouter = router({
  sharedAchievements: advisorProcedure.input(z.string().min(1).max(11)).query(({ ctx, input }) => {
    const { evidence, clerkUserId, shared, ...fields } = getTableColumns(studentAchievements);
    return getDb().select({ ...fields, hasEvidence: isNotNull(evidence).mapWith(Boolean) })
      .from(studentAchievements)
      .innerJoin(clerkStudentRecords, and(eq(clerkStudentRecords.clerkUserId, clerkUserId), eq(clerkStudentRecords.period, "current")))
      .innerJoin(roster, eq(roster.id, clerkStudentRecords.verifiedStudentId))
      .where(and(eq(shared, true), eq(roster.id, input), eq(roster.advisorId, ctx.advisor.id)))
      .orderBy(desc(studentAchievements.date), desc(studentAchievements.id));
  }),
  achievementEvidence: advisorProcedure.input(z.number().int().positive()).query(async ({ ctx, input }) => {
    const [row] = await getDb().select({ evidence: studentAchievements.evidence }).from(studentAchievements)
      .innerJoin(clerkStudentRecords, and(eq(clerkStudentRecords.clerkUserId, studentAchievements.clerkUserId), eq(clerkStudentRecords.period, "current")))
      .innerJoin(roster, eq(roster.id, clerkStudentRecords.verifiedStudentId))
      .where(and(eq(studentAchievements.id, input), eq(studentAchievements.shared, true), eq(roster.advisorId, ctx.advisor.id)));
    if (!row?.evidence) throw new TRPCError({ code: "NOT_FOUND", message: "Evidence is unavailable." });
    return row.evidence;
  }),
  updateDisplayName: advisorProcedure
    .input(z.object({ displayName: z.string().trim().min(1).max(80) }))
    .mutation(async ({ ctx: { advisor }, input }) => {
      await getDb().update(advisors).set({ displayName: input.displayName })
        .where(eq(advisors.id, advisor.id));
    }),
  identify: publicProcedure
    .input(z.object({ key: accessKey }))
    .mutation(({ input }) => studentProfile(input.key)),
  dashboard: advisorProcedure
    .query(async ({ ctx: { advisor, req } }) => {
      const db = getDb();
      const assigned = eq(roster.advisorId, advisor.id);
      const students = await db
        .select({ id: roster.id, name: roster.name })
        .from(roster)
        .where(assigned)
        .orderBy(roster.name);
      const records = await db
        .select({ record: attendanceSubmissions })
        .from(attendanceSubmissions)
        .innerJoin(
          roster,
          eq(roster.id, attendanceSubmissions.verifiedStudentId)
        )
        .where(assigned)
        .orderBy(
          desc(attendanceSubmissions.createdAt),
          desc(attendanceSubmissions.id)
        );
      const history = await db
        .select({ meeting: meetings })
        .from(meetings)
        .innerJoin(roster, eq(roster.id, meetings.studentId))
        .where(assigned)
        .orderBy(desc(meetings.date), desc(meetings.id));
      const linked = alias(clerkStudentRecords, "linked_current");
      const portalRows = await db
        .select({
          studentId: roster.id,
          clerkUserId: clerkStudentRecords.clerkUserId,
          period: clerkStudentRecords.period,
          data: clerkStudentRecords.data,
          updatedAt: clerkStudentRecords.updatedAt,
        })
        .from(roster)
        .innerJoin(linked, and(eq(linked.verifiedStudentId, roster.id), eq(linked.period, "current")))
        .innerJoin(clerkStudentRecords, eq(clerkStudentRecords.clerkUserId, linked.clerkUserId))
        .where(assigned);
      const portalCurrent = portalRows.flatMap(row => {
        if (row.period !== "current") return [];
        const current = currentSemesterSchema.safeParse(row.data);
        if (!current.success || current.data.studentId.toUpperCase() !== row.studentId.toUpperCase()) return [];
        return [{
          ...current.data,
          id: "portal:" + row.clerkUserId,
          verifiedStudentId: row.studentId,
          previousGrades: null,
          gpa: current.data.gpa?.toString() ?? null,
          cgpa: current.data.cgpa?.toString() ?? null,
          createdAt: row.updatedAt,
        }];
      });
      const acceptedAccounts = new Set(portalCurrent.map(row => row.id));
      const portalResults = portalRows.flatMap(row => {
        if (row.period === "current" || !acceptedAccounts.has("portal:" + row.clerkUserId)) return [];
        const result = previousResultSchema.safeParse(row.data);
        if (!result.success || (result.data.studentId &&
            result.data.studentId.toUpperCase() !== row.studentId.toUpperCase())) return [];
        return [{ studentId: row.studentId, period: row.period, result: result.data, updatedAt: row.updatedAt }];
      }).sort((a, b) => b.period.localeCompare(a.period));
      return {
        demoReplay: process.env.NODE_ENV === "development" && demoAdvisorRequests.has(req),
        advisor,
        students,
        records: [...records.map(r => r.record), ...portalCurrent].sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
        ),
        portalResults,
        meetings: history.map(r => r.meeting),
      };
    }),
  addMeeting: advisorProcedure
    .input(
      z.object({
        studentId: z.string().max(11),
        date: z.iso.date(),
        notes: z.string().trim().min(1).max(4000),
        followUp: z.string().trim().max(2000),
        dueDate: z.iso.date().optional(),
        shared: z.boolean().default(false),
      })
      .refine(input => !!input.followUp || (!input.dueDate && !input.shared), "Enter a follow-up before setting its due date or sharing it.")
      .refine(input => !input.dueDate || input.dueDate >= input.date, "The follow-up due date must be on or after the meeting date.")
    )
    .mutation(async ({ input, ctx: { advisor } }) => {
      await getDb().transaction(async tx => {
        const [student] = await tx
          .select({ id: roster.id })
          .from(roster)
          .where(
            and(
              eq(roster.id, input.studentId),
              eq(roster.advisorId, advisor.id)
            )
          )
          .for("update");
        if (!student) throw denied();
        await tx
          .insert(meetings)
          .values({
            studentId: student.id,
            advisorId: advisor.id,
            date: input.date,
            notes: input.notes,
            followUp: input.followUp,
            dueDate: input.dueDate,
            shared: input.shared,
          });
      });
    }),
  completeFollowUp: advisorProcedure
    .input(z.object({ meetingId: z.number().int().positive(), done: z.boolean() }))
    .mutation(async ({ input, ctx: { advisor } }) => {
      await getDb().transaction(async tx => {
        const [item] = await tx.select({ studentId: meetings.studentId, followUp: meetings.followUp })
          .from(meetings).where(eq(meetings.id, input.meetingId));
        if (!item?.followUp) throw denied();
        const [assignment] = await tx.select({ id: roster.id }).from(roster)
          .where(and(eq(roster.id, item.studentId), eq(roster.advisorId, advisor.id))).for("update");
        if (!assignment) throw denied();
        await tx.update(meetings).set({ completedAt: input.done ? new Date() : null })
          .where(eq(meetings.id, input.meetingId));
      });
    }),

  rosterAnalytics: advisorProcedure.query(async ({ ctx: { advisor } }) => {
    const db = getDb();
    const assigned = eq(roster.advisorId, advisor.id);

    // All students for this advisor
    const students = await db.select({ id: roster.id }).from(roster).where(assigned);
    const studentIds = students.map(s => s.id);

    if (!studentIds.length) return {
      totalStudents: 0, submittedCount: 0, meetingCount: 0,
      openFollowUps: 0, completedFollowUps: 0,
      bySemester: [], gpaBuckets: [], attBuckets: [],
      courseFrequency: [], programmeBreakdown: [],
    };

    // All latest submissions per student
    const subs = await db
      .select({
        semester: attendanceSubmissions.semester,
        gpa: attendanceSubmissions.gpa,
        programme: attendanceSubmissions.programme,
        courseAttendance: attendanceSubmissions.courseAttendance,
        verifiedStudentId: attendanceSubmissions.verifiedStudentId,
      })
      .from(attendanceSubmissions)
      .innerJoin(roster, eq(roster.id, attendanceSubmissions.verifiedStudentId))
      .where(assigned)
      .orderBy(desc(attendanceSubmissions.createdAt));

    // Keep only latest per student
    const seen = new Set<string>();
    const latest = subs.filter(s => {
      if (!s.verifiedStudentId || seen.has(s.verifiedStudentId)) return false;
      seen.add(s.verifiedStudentId);
      return true;
    });

    // Submissions by semester (all submissions, not just latest)
    const semMap = new Map<string, number>();
    for (const s of subs) {
      const sem = s.semester ?? "Unknown";
      semMap.set(sem, (semMap.get(sem) ?? 0) + 1);
    }
    const bySemester = [...semMap.entries()]
      .map(([semester, count]) => ({ semester, count }))
      .sort((a, b) => a.semester.localeCompare(b.semester));

    // GPA buckets from latest submission per student
    const gpaBuckets = [
      { range: "< 2.0", label: "At Risk", count: 0 },
      { range: "2.0–2.4", label: "Below Avg", count: 0 },
      { range: "2.5–2.9", label: "Average", count: 0 },
      { range: "3.0–3.4", label: "Good", count: 0 },
      { range: "3.5–4.0", label: "Excellent", count: 0 },
    ];
    for (const s of latest) {
      const g = Number(s.gpa);
      if (!s.gpa || isNaN(g)) continue;
      if (g < 2.0) gpaBuckets[0].count++;
      else if (g < 2.5) gpaBuckets[1].count++;
      else if (g < 3.0) gpaBuckets[2].count++;
      else if (g < 3.5) gpaBuckets[3].count++;
      else gpaBuckets[4].count++;
    }

    // Attendance buckets + course frequency
    const attBuckets = [
      { range: "< 60%", count: 0 },
      { range: "60–79%", count: 0 },
      { range: "80–89%", count: 0 },
      { range: "≥ 90%", count: 0 },
    ];
    const courseMap = new Map<string, number>();
    for (const s of latest) {
      for (const c of (s.courseAttendance as { courseCode: string; courseName: string; attendancePercentage: number | null }[])) {
        const p = c.attendancePercentage;
        if (p !== null) {
          if (p < 60) attBuckets[0].count++;
          else if (p < 80) attBuckets[1].count++;
          else if (p < 90) attBuckets[2].count++;
          else attBuckets[3].count++;
        }
        const label = c.courseCode;
        courseMap.set(label, (courseMap.get(label) ?? 0) + 1);
      }
    }

    // Top 8 courses
    const courseFrequency = [...courseMap.entries()]
      .map(([course, count]) => ({ course, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Programme breakdown
    const progMap = new Map<string, number>();
    for (const s of latest) {
      const p = (s.programme ?? "Unknown")
        .replace("Bachelor in ", "").replace(" (Honours)", "");
      progMap.set(p, (progMap.get(p) ?? 0) + 1);
    }
    const programmeBreakdown = [...progMap.entries()]
      .map(([programme, count]) => ({ programme, count }))
      .sort((a, b) => b.count - a.count);

    // Meetings & follow-ups
    const [meetingRow] = await db.select({ total: count() }).from(meetings)
      .innerJoin(roster, eq(roster.id, meetings.studentId)).where(assigned);
    const [openRow] = await db.select({ total: count() }).from(meetings)
      .innerJoin(roster, eq(roster.id, meetings.studentId))
      .where(and(assigned, ne(meetings.followUp, ""), isNull(meetings.completedAt)));
    const [doneRow] = await db.select({ total: count() }).from(meetings)
      .innerJoin(roster, eq(roster.id, meetings.studentId))
      .where(and(assigned, ne(meetings.followUp, ""), isNotNull(meetings.completedAt)));

    return {
      totalStudents: studentIds.length,
      submittedCount: seen.size,
      meetingCount: Number(meetingRow?.total ?? 0),
      openFollowUps: Number(openRow?.total ?? 0),
      completedFollowUps: Number(doneRow?.total ?? 0),
      bySemester,
      gpaBuckets,
      attBuckets,
      courseFrequency,
      programmeBreakdown,
    };
  }),
});
import {demoAdvisorRequests} from "./clerkPortal";
