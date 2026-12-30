import names from "../shared/cfgs-names.json" with {type:"json"};
import { randomBytes } from "node:crypto";
import pg from "pg";

// Lecturer entries from https://aiu.edu.my/centre-for-foundation-and-general-studies/
const lecturers = [
  ["mohd-fadli", "Mohd Fadli bin Zakaria"],
  ["farah-nadiah", "Farah Nadiah binti Abdul Kudus"],
  ["muhd-norizam", "Muhd Norizam bin Jamian"],
  ["wan-nor-iffah", "Wan Nor Iffah Hafiza binti Wan Mohd Fathi"],
];
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query("BEGIN");
  for (const [group, [slug, name]] of lecturers.entries()) {
    await db.query(
      "INSERT INTO advisors (id, name, key_hash) SELECT $1, $2::text, $3 WHERE NOT EXISTS (SELECT 1 FROM advisors WHERE lower(name)=lower($2::text)) ON CONFLICT (id) DO NOTHING",
      ["demo-cfgs-" + slug, name, randomBytes(32).toString("hex")]
    );
    for (let index = 0; index < 20; index++) {
      const number = String(group * 20 + index + 1).padStart(3, "0");
      const studentId = "AIUCFGS0" + number;
      const fullName = names[Number(number)-1];
      const advisorId = "demo-cfgs-" + slug;
      const account = "demo-cfgs-student-" + number;
      await db.query(
        "INSERT INTO student_roster (id,name,advisor_id,key_hash) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING",
        [studentId, fullName, advisorId, randomBytes(32).toString("hex")]
      );
      const owner = await db.query("SELECT name,advisor_id FROM student_roster WHERE id=$1", [studentId]);
      if (owner.rows[0].name !== fullName || owner.rows[0].advisor_id !== advisorId)
        throw new Error("Existing roster conflict for " + studentId);
      const school = "Centre for Foundation and General Studies";
      const programme = index % 2 ? "Foundation in Arts" : "Foundation in Computing";
      const profiles = [
        ["A","A","A-","F"], ["B","B","B-","B-"], ["A-","B","C+","B-"],
        ["B+","B","B-","C+"], ["A","B-","B","C"], ["B","B+","B","B-"],
        ["A","B+","C+","B"], ["A-","B+","B","B+"], ["A","A-","B+","B"],
        ["A","A","A-","A"],
      ];
      const rank = (index * 7 + group * 3) % 20;
      const grades = profiles[Math.floor(rank / 2)];
      const attendance = Math.min(100, 47 + rank * 3 + group + (index % 3));
      const points = { A: 4, "A-": 3.67, "B+": 3.33, B: 3, "B-": 2.67, "C+": 2.33, C: 2, F: 0 };
      const gpa = (grades.reduce((sum, grade) => sum + points[grade], 0) / grades.length).toFixed(2);
      const courses = ["English", "Mathematics", "Study Skills", "Computing Basics"].map((title, i) => ({
        code: "CFG10" + i, name: title, credits: "3", grade: grades[i],
      }));
      const current = {
        fullName, preferredName:fullName.split(" ")[0], studentId, school, programme, studentAdvisor: name,
        intakeYear: "2025/2026 October", semester: "Semester 2", gpa: null, cgpa: null,
        courseAttendance: ["Communication", "Critical Thinking", "Academic Writing"].map((courseName, i) => ({
          courseCode: "CFG20" + i, courseName, attendancePercentage: Math.min(100, 65 + rank * 2 + (index * 3 + i * 7) % 13),
        })),
      };
      const result = { studentId, studentName: fullName, school, programme, courses, gpa, cgpa: gpa,
        academicSession: "2025/2026", semester: "1", registeredUnits: "12", countedCredits: "12",
        attendance, cumulativeCredits: grades.includes("F") ? "9" : "12" };
      await db.query(
        `INSERT INTO clerk_student_records (clerk_user_id, verified_student_id, period, data)
         VALUES ($1,$2,'current',$3), ($1,$2,'2025/2026 Semester 1',$4)
         ON CONFLICT (clerk_user_id, period) DO UPDATE SET data=excluded.data, updated_at=now()
         WHERE clerk_student_records.verified_student_id=excluded.verified_student_id`,
        [account, studentId, current, result]
      );
      // Reserve 001 for the interactive replay. Preserve any existing weekly history.
      if (number === "001") continue;
      for (const week of [1, 2, 3]) {
        const snapshot = {
          week, date: ["2026-01-12","2026-01-19","2026-01-26"][week-1],
          courses: current.courseAttendance.map((course, i) => ({
            code: course.courseCode, credits: 3, repeat: false,
            attendance: Math.min(100, Math.max(0, course.attendancePercentage +
              ((index + i * 3 + week * 5) % 11) - 5)),
          })),
        };
        await db.query(
          `INSERT INTO progress_snapshots (clerk_user_id,semester,intake_year,data)
           SELECT $1::varchar,$2,$3,$4 WHERE NOT EXISTS (
             SELECT 1 FROM progress_snapshots WHERE clerk_user_id=$1 AND data->>'week'=$5
           )`, [account,current.semester,current.intakeYear,snapshot,String(week)]
        );
      }
    }
  }
  await db.query("COMMIT");
} finally {
  await db.end();
}

