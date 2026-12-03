import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { grades, courseList, formatIntake, semesterList } from "@shared/courses";

export default function Advisor() {
  const [key, setKey] = useState("");
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [course, setCourse] = useState<string>(courseList[0].code);
  const dashboard = trpc.advising.dashboard.useMutation();
  const meeting = trpc.advising.addMeeting.useMutation();
  const data = dashboard.data;
  if (!data)
    return (
      <main className="admin-shell">
        <form
          className="admin-login-card admin-login-form"
          onSubmit={e => {
            e.preventDefault();
            dashboard.mutate({ key });
          }}
        >
          <h1>Advisor sign in</h1>
          <label>
            Advisor access key
            <input
              required
              type="password"
              value={key}
              onChange={e => setKey(e.target.value.trim())}
            />
          </label>
          <button disabled={dashboard.isPending}>Open dashboard</button>
          {dashboard.error && (
            <p role="alert">Unable to open your dashboard.</p>
          )}
          <a href="/">Student form</a>
        </form>
      </main>
    );
  const student = data.students.find(s => s.id === selected);
  // The server orders submissions newest first, including repeat submissions.
  const latestByStudent = new Map<string, (typeof data.records)[number]>();
  for (const record of data.records) {
    if (record.verifiedStudentId && !latestByStudent.has(record.verifiedStudentId))
      latestByStudent.set(record.verifiedStudentId, record);
  }
  const latest = Array.from(latestByStudent.values());
  const query = search.trim().toLowerCase();
  const visibleStudents = data.students.filter(s => {
    const record = latestByStudent.get(s.id);
    return (s.name.toLowerCase().includes(query) || s.id.toLowerCase().includes(query))
      && (!gradeFilter || record?.courseAttendance.some(c => c.courseCode === course && c.grade === gradeFilter));
  });
  const history = data.records.filter(r => r.verifiedStudentId === selected);
  const semesterResults = semesterList.flatMap(semester => history.find(r => r.semester === semester) ?? []);
  const entries = latest.flatMap(r =>
    r.courseAttendance.filter(c => c.courseCode === course)
  );
  return (
    <main className="admin-shell advisor-page">
      <header>
        <h1>{data.advisor.name}</h1>
        <button onClick={() => location.replace("/advisor")}>Sign out</button>
      </header>
      {student ? (
        <>
          <button onClick={() => setSelected("")}>
            ← All assigned students
          </button>
          <h2>{student.name}</h2>
          <p>{student.id}</p>
          {semesterResults.length > 0 && <section><h3>GPA by semester</h3>
            <p>Latest reported result for each semester, on a 4.00 scale.</p>
            {semesterResults.map(r => <div className="grade-bar" key={r.id}>
              <span>{r.semester}</span>
              {r.gpa === null ? <span>Unreported</span> : <><meter min={0} max={4} value={Number(r.gpa)} aria-label={r.semester + " GPA"} /><strong>{r.gpa}</strong></>}
            </div>)}
          </section>}
          {!history.length && <p>No academic submission yet.</p>}
          {history.map(r => (
              <section key={r.id}>
                <h3>
                  {r.semester} · {formatIntake(r.intakeYear)}
                </h3>
                <p>
                  Submitted {new Date(r.createdAt).toLocaleDateString()} · GPA{" "}
                  {r.gpa ?? "—"} · CGPA {r.cgpa ?? "—"}
                </p>
                <table>
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th>Grade</th>
                      <th>Attendance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.courseAttendance.map(c => (
                      <tr key={c.courseCode}>
                        <td>{c.courseName}</td>
                        <td>{c.grade ?? "—"}</td>
                        <td>{c.attendancePercentage}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!!r.previousGrades?.length && (
                  <>
                    <h4>Reported previous grades</h4>
                    {r.previousGrades.map(p => (
                      <p key={p.semester + p.courseCode}>
                        {p.semester} · {p.courseCode} · {p.grade}
                      </p>
                    ))}
                  </>
                )}
              </section>
            ))}
          <section>
            <h3>Advising meetings</h3>
            {!data.meetings.some(m => m.studentId === selected) && (
              <p>No meetings recorded.</p>
            )}
            {data.meetings
              .filter(m => m.studentId === selected)
              .map(m => (
                <article key={m.id}>
                  <strong>{m.date}</strong>
                  <p>{m.notes}</p>
                  <p>{m.followUp}</p>
                </article>
              ))}
            <form
              className="field"
              onSubmit={async e => {
                e.preventDefault();
                const form = e.currentTarget;
                const fields = new FormData(form);
                try {
                  await meeting.mutateAsync({
                    key,
                    studentId: selected,
                    date: String(fields.get("date")),
                    notes: String(fields.get("notes")),
                    followUp: String(fields.get("followUp")),
                  });
                  form.reset();
                  dashboard.mutate({ key });
                } catch {
                  /* Error shown below. */
                }
              }}
            >
              <label>
                Meeting date
                <input name="date" type="date" required />
              </label>
              <label>
                Meeting notes
                <textarea name="notes" required maxLength={4000} />
              </label>
              <label>
                Follow-up
                <textarea name="followUp" maxLength={2000} />
              </label>
              <button disabled={meeting.isPending}>Save meeting</button>
              {meeting.error && <p role="alert">Unable to save meeting.</p>}
            </form>
          </section>
        </>
      ) : (
        <>
          <section>
            <h2>Course grade distribution</h2>
            <label>
              Course{" "}
              <select value={course} onChange={e => {setCourse(e.target.value); setGradeFilter("");}}>
                {courseList.map(c => (
                  <option value={c.code} key={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Latest submission per student · {entries.length} reporting this
              course · {entries.filter(c => !c.grade).length} missing grades
            </p>
            {grades.map(g => {
              const count = entries.filter(c => c.grade === g).length;
              return (
                <div className="grade-bar" key={g}>
                  <span>{g}</span>
                  <meter
                    aria-label={g + " grade count"}
                    value={count}
                    max={Math.max(1, entries.length)}
                  />
                  <span>{count}</span>
                </div>
              );
            })}
          </section>
          <section>
            <h2>Assigned students ({data.students.length})</h2>
            <div className="advisor-filters">
              <label>Find a student<input type="search" placeholder="Name or student ID" value={search} onChange={e => setSearch(e.target.value)} /></label>
              <label>Grade in {course}<select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)}>
                <option value="">All assigned students</option>{grades.map(g => <option key={g}>{g}</option>)}
              </select></label>
            </div>
            <p aria-live="polite">{visibleStudents.length} shown · {latest.length} of {data.students.length} assigned students have submitted</p>
            {(search || gradeFilter) && <button onClick={() => {setSearch(""); setGradeFilter("");}}>Clear filters</button>}
            {visibleStudents.map(s => (
              <button
                className="roster-row"
                key={s.id}
                onClick={() => setSelected(s.id)}
              >
                <strong>{s.name}</strong> · {s.id}
                <span className="roster-status">{latestByStudent.get(s.id)?.semester ?? "Awaiting submission"} →</span>
              </button>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
