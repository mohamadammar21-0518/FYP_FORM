import { z } from "zod";
import { semesterList, matchesPrintedSemester } from "./courses";
import { currentSemesterSchema, reviewedResultSchema } from "./studentPortal";
import { attendancePlanInput } from "./attendancePlan";

export const blankCourse = {
  code: "",
  name: "",
  credits: "",
  attended: "",
  held: "",
  total: "",
  classesPerWeek: "",
};
const field = z.string().max(150);
export const setupDraft = z.object({
  step: z.number().int().min(0).max(3),
  fullName: field,
  preferredName: field,
  country: z.string().trim().max(90).optional(),
  studentId: field,
  school: field,
  programme: field,
  studentAdvisor: field,
  intakeYear: field,
  academicSession: field,
  teachingWeeks: z.string().max(3).optional(),
    throughWeek:z.string().max(3).optional(),
  semester: z.enum(semesterList),
  courses: z
    .array(
      z.object({
        code: field,
        name: field,
        credits: field,
        attended: field,
        held: field,
        total: field,
        classesPerWeek: z.string().max(3).optional(),
      })
    )
    .min(1)
    .max(10),
  results: z
    .record(
      z.string().regex(/^20\d{2}\/20\d{2} Semester [1-9]$/),
      reviewedResultSchema
    )
    .refine(v => Object.keys(v).length <= 8),
});
export type SetupDraft = z.infer<typeof setupDraft>;
export const saveProfile = currentSemesterSchema
  .and(
    z.object({
      setup: z
        .object({
          results: setupDraft.shape.results,
          plans: z.array(attendancePlanInput).max(10),
        })
        .optional(),
    })
  )
  .superRefine((v, ctx) => {
    if (!v.setup) return;
    const issue = (message: string) =>
      ctx.addIssue({ code: "custom", message });
    const seen = new Set<string>();
    for (const [key, result] of Object.entries(v.setup.results)) {
      const year = key.slice(0, 9),
        term = key.slice(10) as typeof v.semester;
      if (
        seen.has(term) ||
        semesterList.indexOf(term) >= semesterList.indexOf(v.semester) ||
        +year.slice(5) !== +year.slice(0, 4) + 1 ||
        year > (v.academicSession ?? "9999") ||
        !matchesPrintedSemester(term, result.semester) ||
        (result.academicSession && result.academicSession !== year) ||
        (result.studentId &&
          result.studentId.toUpperCase() !== v.studentId.toUpperCase())
      )
        issue("Check the student ID, session and semester on " + key + ".");
      seen.add(term);
    }
    const codes = new Set<string>();
    for (const plan of v.setup.plans) {
      const course = v.courseAttendance.find(
        c => c.courseCode === plan.courseCode
      );
      if (
        !course ||
        codes.has(plan.courseCode) ||
        course.attendancePercentage !==
          (plan.held ? (plan.attended / plan.held) * 100 : null)
      )
        issue("Check class counts for " + plan.courseCode);
      codes.add(plan.courseCode);
    }
  });
