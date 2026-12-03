import { useState } from "react";
import Home, { type StudentSubmission } from "./Home";

const storageKey = "fyp-student-preview-v1";
const profile = {
  fullName: "Demo Student",
  studentId: "AIUDEMO0001",
  studentAdvisor: "Demo Advisor",
};
type Record = StudentSubmission & {
  id: string;
  savedAt: string;
  academicYear: string;
};
const attendanceThreshold = 80;

export default function StudentPreview() {
  const [records, setRecords] = useState<Record[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const year = new Date().getFullYear();
  const [academicYear, setAcademicYear] = useState(year + "/" + (year + 1));
  const [editing, setEditing] = useState(false);
  const latest = records[0];
  const periods = new Map<string, Record>();
  for (const record of records) {
    const period = record.academicYear + " " + record.semester;
    if (!periods.has(period)) periods.set(period, record);
  }

  if (editing) {
    return (
      <>
        <div className="student-preview-strip">
          <button type="button" onClick={() => setEditing(false)}>
            Back to overview
          </button>
          <span>Fictional student preview · {academicYear}</span>
        </div>
        <Home
          preview={{
            profile,
            initial: records.find(
              record => record.academicYear === academicYear
            ),
            save(submission) {
              const next = [
                {
                  ...submission,
                  id: crypto.randomUUID(),
                  savedAt: new Date().toISOString(),
                  academicYear,
                },
                ...records,
              ];
              localStorage.setItem(storageKey, JSON.stringify(next));
              setRecords(next);
              setEditing(false);
            },
          }}
        />
      </>
    );
  }

  return (
    <main className="admin-shell advisor-page student-preview">
      <header>
        <div>
          <p>Student dashboard · Local preview</p>
          <h1>{profile.fullName}</h1>
          <p>
            {profile.studentId} · Advisor {profile.studentAdvisor}
          </p>
        </div>
      </header>
      <section>
        <h2>Academic overview</h2>
        <dl className="student-preview-stats">
          <div>
            <dt>Latest reported period</dt>
            <dd>
              {latest
                ? latest.academicYear + " · " + latest.semester
                : "Unreported"}
            </dd>
          </div>
          <div>
            <dt>GPA</dt>
            <dd>{latest?.gpa?.toFixed(2) ?? "Unreported"}</dd>
          </div>
          <div>
            <dt>CGPA</dt>
            <dd>{latest?.cgpa?.toFixed(2) ?? "Unreported"}</dd>
          </div>
        </dl>
        <form
          onSubmit={e => {
            e.preventDefault();
            setEditing(true);
          }}
        >
          <label>
            Academic year{" "}
            <input
              value={academicYear}
              onChange={e => setAcademicYear(e.target.value)}
              required
              pattern="[0-9]{4}/[0-9]{4}"
            />
          </label>
          <button>
            {latest
              ? "Start or update a submission"
              : "Start your first submission"}
          </button>
        </form>
        {!latest && (
          <p>Submit your academic details to see your results here.</p>
        )}
        <p>Use fictional data. This preview saves in this browser.</p>
      </section>
      {latest && (
        <>
          <section>
            <h2>GPA and CGPA by academic period</h2>
            {[...periods.entries()]
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([period, record]) => (
                <div key={period}>
                  <h3>{period}</h3>
                  {(["gpa", "cgpa"] as const).map(metric => (
                    <div className="grade-bar" key={metric}>
                      <span>{metric.toUpperCase()}</span>
                      {record[metric] === null ? (
                        <span>Unreported</span>
                      ) : (
                        <>
                          <meter
                            min={0}
                            max={4}
                            value={record[metric]}
                            aria-label={period + " " + metric.toUpperCase()}
                          />
                          <strong>{record[metric].toFixed(2)}</strong>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              ))}
          </section>
          <section>
            <h2>Submission history</h2>
            <p>
              Attendance below {attendanceThreshold}% is flagged for review.
            </p>
            {records.map(record => (
              <details key={record.id}>
                <summary>
                  {record.academicYear} · {record.semester} ·{" "}
                  {new Date(record.savedAt).toLocaleString()}
                </summary>
                <p>
                  GPA {record.gpa?.toFixed(2) ?? "unreported"} · CGPA{" "}
                  {record.cgpa?.toFixed(2) ?? "unreported"}
                </p>
                <ul>
                  {record.courseAttendance.map(course => (
                    <li key={course.courseCode}>
                      {course.courseName} · {course.grade} ·{" "}
                      {course.attendancePercentage}%{" "}
                      {course.attendancePercentage < attendanceThreshold && (
                        <strong>Low attendance</strong>
                      )}
                    </li>
                  ))}
                </ul>
                {record.previousGrades.length > 0 && (
                  <>
                    <h3>Previous grades</h3>
                    <ul>
                      {record.previousGrades.map(grade => (
                        <li key={grade.semester + grade.courseCode}>
                          {grade.semester} · {grade.courseCode} · {grade.grade}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </details>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
