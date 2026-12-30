import { z } from "zod";
import {
  grades,
  isValidIntake,
  schoolList,
  semesterList,
} from "./courses";

const score = z.number().min(0).max(4);
export const currentSemesterSchema = z
  .object({
    fullName: z.string().trim().min(1).max(150),
    studentId: z
      .string()
      .trim()
      .regex(/^AIU[A-Z0-9]{8}$/i),
    studentAdvisor: z.string().trim().min(1).max(150),
    intakeYear: z.string().refine(isValidIntake, "Select a valid intake."),
    semester: z.enum(semesterList),
    school: z.string().trim().min(1).max(150),
    programme: z.string().trim().min(1).max(150),
    courseAttendance: z
      .array(
        z
          .object({
            courseCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9 -]{0,17}$/),
            courseName: z.string().trim().min(1).max(150),
            credits: z.number().int().min(1).max(30).optional(),
            classesPerWeek: z.number().int().min(1).max(50).optional(),
            grade: z.enum(grades).optional(),
            attendancePercentage: z.number().min(0).max(100).nullable(),
          })
      )
      .min(1)
      .max(10),
    gpa: score.nullable(),
    teachingWeeks: z.number().int().min(1).max(52).optional(),
    country: z.string().trim().max(90).optional(),
    preferredName: z.string().trim().max(60).optional(),
    academicSession: z.string().regex(/^20\d{2}\/20\d{2}$/).refine(s=>Number(s.slice(5))===Number(s.slice(0,4))+1).optional(),
    cgpa: score.nullable(),
  })
  .refine(
    value =>
      schoolList.some(
        school =>
          school.name === value.school &&
          school.programmes.some(programme => programme === value.programme)
      ),
    "Select a programme for your school."
  )
  .refine(
    value =>
      new Set(value.courseAttendance.map(row => row.courseCode)).size ===
      value.courseAttendance.length,
    "Select each course only once."
  );

const optionalText = z.string().trim().max(160).optional();
const scoreText = z
  .string()
  .refine(
    value =>
      value === "" || (/^\d(?:\.\d+)?$/.test(value) && Number(value) <= 4)
  );
export const previousResultSchema = z
  .object({
    courses: z
      .array(
        z.object({
          code: z.string().trim().min(1).max(18),
          name: z.string().trim().min(1).max(150),
          grade: z.string().trim().min(1).max(18),
          credits: optionalText,
          remarks: optionalText,
        })
      )
      .min(1)
      .max(50),
    cgpa: scoreText,
    attendance: z.number().min(0).max(100).optional(),
    gpa: scoreText.optional().default(""),
    studentName: optionalText,
    studentId: optionalText,
    school: optionalText,
    programme: optionalText,
    academicSession: optionalText,
    semester: optionalText,
    registeredUnits: optionalText,
    countedCredits: optionalText,
    cumulativeCredits: optionalText,
  })
  .refine(
    value =>
      new Set(value.courses.map(row => row.code.toUpperCase())).size ===
      value.courses.length,
    "Each course needs a unique code."
  );

export type CurrentSemester = z.infer<typeof currentSemesterSchema>;
export type PreviousResult = z.infer<typeof previousResultSchema>;

export const reviewedResultSchema = previousResultSchema.superRefine((result, ctx) => {
  result.courses.forEach((course, index) => {
    if (!/^(?:[A-F][+-]?|F\*|P|PASS|FAIL)$/i.test(course.grade)) {
      ctx.addIssue({
        code: "custom",
        path: ["courses", index, "grade"],
        message: "Enter a letter grade such as A-, or a printed pass/fail result.",
      });
    }
  });
});
