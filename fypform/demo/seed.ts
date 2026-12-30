import "dotenv/config";
import { createHash, randomBytes } from "node:crypto";
import { writeFile, unlink } from "node:fs/promises";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { advisors, attendanceSubmissions, meetings, roster } from "../drizzle/schema";
import { courseList, grades, semesterList } from "../shared/courses";

const hash = (key: string) => createHash("sha256").update(key).digest("hex");
const key = () => randomBytes(32).toString("hex");

async function main() {
  const output = process.argv[2];
  const database = process.env.DEMO_DATABASE_URL;
  if (!output || !database) throw new Error("Set DEMO_DATABASE_URL and provide a private output file path.");
  if (!/demo/i.test(new URL(database).pathname)) throw new Error("Use a separate database with demo in its name.");
  const pool = new Pool({ connectionString: database });
  const db = drizzle(pool);
  let createdFile = false;
  try {
    const accounts = Array.from({ length: 10 }, (_, a) => ({
      id: "fyp-demo-advisor-" + (a + 1),
      name: "Demo Advisor " + (a + 1),
      accessKey: key(),
      students: Array.from({ length: 10 }, (_, s) => ({
        id: "AIUDEMO" + String(a * 10 + s + 1).padStart(4, "0"),
        name: "Demo Student " + (a * 10 + s + 1),
        accessKey: key(),
      })),
    }));
    await writeFile(output, JSON.stringify(accounts.map(({ id, name, students }) => ({ id, name, students })), null, 2), { flag: "wx", mode: 0o600 });
    createdFile = true;
    await db.transaction(async tx => {
      for (const [a, advisor] of accounts.entries()) {
        await tx.insert(advisors).values({ id: advisor.id, name: advisor.name, keyHash: hash(advisor.accessKey) });
        for (const [s, student] of advisor.students.entries()) {
          await tx.insert(roster).values({ id: student.id, name: student.name, advisorId: advisor.id, keyHash: hash(student.accessKey) });
          if (s === 0) continue;
          const courses = courseList.slice(0, 5);
          await tx.insert(attendanceSubmissions).values({
            studentId: student.id,
            verifiedStudentId: student.id,
            fullName: student.name,
            studentAdvisor: advisor.name,
            intakeYear: "2025/2026 October",
            semester: semesterList[s % 3],
            programme: "Bachelor in Data Science (Honours)",
            school: "School of Computing and Informatics",
            gpa: (2.5 + s / 10).toFixed(2),
            cgpa: (2.75 + s / 10).toFixed(2),
            courseAttendance: courses.map((course, c) => ({
              courseCode: course.code,
              courseName: course.name,
              attendancePercentage: 65 + ((s * 9 + c * 5 + a) % 36),
              grade: grades[(a + s + c) % grades.length],
            })),
          });
          if (s === 1) await tx.insert(meetings).values({
            advisorId: advisor.id,
            studentId: student.id,
            date: "2025-11-04",
            notes: "Fictional advising session.",
            followUp: "Bring the updated attendance record.",
            dueDate: "2025-11-18",
          });
        }
      }
    });
    console.log("Created 10 fictional advisors and 100 students.");
  } catch (error) {
    if (createdFile) await unlink(output);
    throw error;
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Unable to seed the demonstration database.");
  process.exitCode = 1;
});
