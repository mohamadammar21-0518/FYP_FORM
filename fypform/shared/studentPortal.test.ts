import { describe, expect, it } from "vitest";
import { matchesPrintedSemester } from "./courses";
import { currentSemesterSchema, previousResultSchema, reviewedResultSchema } from "./studentPortal";

describe("student portal records", () => {
  it("normalizes missing historical GPA to blank while preserving the provided CGPA", () => {
    const parsed = reviewedResultSchema.parse({cgpa:"3.50",courses:[{code:"TST1001",name:"Earlier course",grade:"A-"}]});
    expect(parsed.gpa).toBe("");
    expect(parsed.cgpa).toBe("3.50");
  });
  it("accepts attendance for a course outside the starter list", () => {
    const current = currentSemesterSchema.parse({
      fullName: "Demo Student",
      studentId: "AIU00000001",
      studentAdvisor: "Demo Advisor",
      intakeYear: "2025/2026 October",
      semester: "Semester 2",
      school: "School of Computing and Informatics",
      programme: "Bachelor in Data Science (Honours)",
      courseAttendance: [{ courseCode: "tst2001", courseName: "Example Course", attendancePercentage: 76 }],
      gpa: null,
      cgpa: null,
    });
    expect(current.courseAttendance[0].courseCode).toBe("TST2001");
  });

  it("rejects malformed printed semesters and tolerates an omitted label", () => {
    expect(matchesPrintedSemester("Semester 4", "unreadable")).toBe(false);
    expect(matchesPrintedSemester("Semester 4", "2")).toBe(false);
    expect(matchesPrintedSemester("Semester 4", "1")).toBe(true);
    expect(matchesPrintedSemester("Semester 4", "")).toBe(true);
  });

  it("requires a valid grade on new saves while keeping legacy records readable", () => {
    const result = { cgpa: "3.50", courses: [{ code: "TST2001", name: "Example Course", grade: "ABG" }] };
    expect(previousResultSchema.safeParse(result).success).toBe(true);
    expect(reviewedResultSchema.safeParse(result).success).toBe(false);
    expect(reviewedResultSchema.safeParse({
      ...result,
      courses: [{ ...result.courses[0], grade: "A-" }],
    }).success).toBe(true);
  });
});
