import { createHash } from "node:crypto";
import { and, eq, desc } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  advisors,
  roster,
  attendanceSubmissions,
  meetings,
} from "../drizzle/schema";
import { getDb } from "./db";
import { publicProcedure, router } from "./_core/trpc";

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
async function advisorProfile(key: string) {
  const [row] = await getDb()
    .select({ id: advisors.id, name: advisors.name })
    .from(advisors)
    .where(eq(advisors.keyHash, digest(key)));
  if (!row) throw denied();
  return row;
}
export const advisingRouter = router({
  identify: publicProcedure
    .input(z.object({ key: accessKey }))
    .mutation(({ input }) => studentProfile(input.key)),
  dashboard: publicProcedure
    .input(z.object({ key: accessKey }))
    .mutation(async ({ input }) => {
      const advisor = await advisorProfile(input.key);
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
      return {
        advisor,
        students,
        records: records.map(r => r.record),
        meetings: history.map(r => r.meeting),
      };
    }),
  addMeeting: publicProcedure
    .input(
      z.object({
        key: accessKey,
        studentId: z.string().max(11),
        date: z.iso.date(),
        notes: z.string().trim().min(1).max(4000),
        followUp: z.string().trim().max(2000),
      })
    )
    .mutation(async ({ input }) => {
      const advisor = await advisorProfile(input.key);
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
          });
      });
    }),
});
