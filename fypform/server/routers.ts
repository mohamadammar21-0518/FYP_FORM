import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { advisors, roster } from "../drizzle/schema";
import { getDb } from "./db";
import { digest } from "./advising";
import { accessKey, advisingRouter, studentProfile } from "./advising";
import { z } from "zod";
import {
  grades,
  courseList,
  intakeList,
  semesterList,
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

function requireAdmin(password: string) {
  const configuredPassword = process.env.ADMIN_PASSWORD;
  if (!configuredPassword?.trim() || password !== configuredPassword) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Incorrect password.",
    });
  }
}

export const appRouter = router({
  advising: advisingRouter,
  studentSurvey: router({
    submit: publicProcedure
      .input(
        z
          .object({
            key: accessKey,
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
            intakeYear: z.enum(intakeList),
            semester: z.enum(semesterList),
            school: z.string().trim().min(1, "Select your school.").max(150),
            programme: z.string().trim().min(1, "Select your programme.").max(150),
            courseAttendance: z
              .array(
                z.object({
                  courseCode: z.string().min(1),
                  courseName: z.string().min(1),
                  grade: z.enum(grades),
                  attendancePercentage: z.number().finite().min(0).max(100),
                })
              )
              .min(1, "Add at least one course.")
              .max(10),
            gpa: gpaField.nullable(),
            cgpa: gpaField.nullable(),
          })
          .refine(
            input =>
              input.semester === "Semester 1" ||
              (input.gpa !== null && input.cgpa !== null),
            { message: "Enter both GPA and CGPA." }
          )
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
      .mutation(async ({ input }) => {
        const profile = await studentProfile(input.key);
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
            studentId: input.studentId,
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
    directory: publicProcedure
      .input(z.object({ password: z.string() }))
      .query(async ({ input, ctx }) => {
        if (ctx.req.method !== "POST")
          throw new TRPCError({ code: "METHOD_NOT_SUPPORTED" });
        requireAdmin(input.password);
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
        };
      }),
    enroll: publicProcedure
      .input(
        z.object({
          password: z.string(),
          role: z.enum(["advisor", "student"]),
          id: z.string().trim().min(1).max(80),
          name: z.string().trim().min(1).max(150),
          advisorId: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        requireAdmin(input.password);
        const key = randomBytes(32).toString("hex");
        const values = {
          id: input.id.toUpperCase(),
          name: input.name,
          keyHash: digest(key),
        };
        if (input.role === "advisor")
          await getDb().insert(advisors).values(values);
        else {
          if (!/^AIU[A-Z0-9]{8}$/.test(values.id) || !input.advisorId)
            throw new TRPCError({
              code: "BAD_REQUEST",
                message: "Student ID must contain AIU followed by 8 letters or digits. Select an assigned advisor.",
            });
          const existing = await getDb().select({id:roster.id}).from(roster).where(eq(roster.id,values.id));
          if (existing.length) throw new TRPCError({code:"CONFLICT",message:"This student ID is already enrolled. Use Replace a lost access key to issue a new key."});
          await getDb()
            .insert(roster)
            .values({ ...values, advisorId: input.advisorId });
        }
        return { key };
      }),
    rotateKey: publicProcedure
      .input(
        z.object({
          password: z.string(),
          role: z.enum(["student", "advisor"]),
          id: z.string().min(1).max(80),
        })
      )
      .mutation(async ({ input }) => {
        requireAdmin(input.password);
        const table = input.role === "advisor" ? advisors : roster;
        const key = randomBytes(32).toString("hex");
        const changed = await getDb()
          .update(table)
          .set({ keyHash: digest(key) })
          .where(eq(table.id, input.id))
          .returning({ id: table.id });
        if (!changed.length) throw new TRPCError({ code: "NOT_FOUND" });
        return { key };
      }),
    assign: publicProcedure
      .input(
        z.object({
          password: z.string(),
          studentId: z.string(),
          advisorId: z.string(),
        })
      )
      .mutation(async ({ input }) => {
        requireAdmin(input.password);
        const changed = await getDb()
          .update(roster)
          .set({ advisorId: input.advisorId })
          .where(eq(roster.id, input.studentId))
          .returning({ id: roster.id });
        if (!changed.length) throw new TRPCError({ code: "NOT_FOUND" });
      }),
    login: publicProcedure
      .input(z.object({ password: z.string() }))
      .mutation(({ input }) => {
        requireAdmin(input.password);
        return { success: true } as const;
      }),

    getSubmissions: publicProcedure
      .input(z.object({ password: z.string() }))
      .query(async ({ input, ctx }) => {
        if (ctx.req.method !== "POST")
          throw new TRPCError({ code: "METHOD_NOT_SUPPORTED" });
        requireAdmin(input.password);
        return getAllSubmissions();
      }),

    deleteSubmission: publicProcedure
      .input(z.object({ password: z.string(), id: z.number() }))
      .mutation(async ({ input }) => {
        requireAdmin(input.password);
        await deleteSubmission(input.id);
        return { success: true } as const;
      }),

    deleteAll: publicProcedure
      .input(z.object({ password: z.string() }))
      .mutation(async ({ input }) => {
        requireAdmin(input.password);
        await deleteAllSubmissions();
        return { success: true } as const;
      }),
  }),
});

export type AppRouter = typeof appRouter;
