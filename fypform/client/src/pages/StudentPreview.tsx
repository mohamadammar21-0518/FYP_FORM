import { useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  ArrowDownRight,
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  Plus,
} from "lucide-react";
import Home, { type StudentSubmission } from "./Home";
import "./student-portal.css";
import PreviousResults from "./PreviousResults";
import StudentInsights from "./StudentInsights";
import type { CurrentSemester, PreviousResult } from "@shared/studentPortal";

const storageKey = "fyp-student-preview-v1";
const sessionKey = "fyp-student-demo-session";
const profile = {
  fullName: "Demo Student",
  studentId: "AIUDEMO0001",
  studentAdvisor: "Demo Advisor",
};
type Submission = StudentSubmission & {
  id: string;
  savedAt: string;
  academicYear: string;
};

const fictionalAttendance: CurrentSemester["courseAttendance"] = [
  { courseCode: "DEMO101", courseName: "Programming Fundamentals", attendancePercentage: 94 },
  { courseCode: "DEMO102", courseName: "Introduction to Statistics", attendancePercentage: 76 },
  { courseCode: "DEMO103", courseName: "Academic Writing", attendancePercentage: 88 },
];
const fictionalResults: [string, PreviousResult][] = [
  ["2026/2027 Semester 2", { courses: [], gpa: "3.48", cgpa: "3.36" }],
  ["2026/2027 Semester 1", { courses: [], gpa: "3.24", cgpa: "3.24" }],
];

export default function StudentPreview() {
  const [showExample, setShowExample] = useState(false);
  const [signedIn, setSignedIn] = useState(() => {
    try {
      return sessionStorage.getItem(sessionKey) === "active";
    } catch {
      return false;
    }
  });
  const [records, setRecords] = useState<Submission[]>(() => {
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
  const [notice, setNotice] = useState("");
  const latest = records[0];
  const periods = new Map<string, Submission>();
  for (const record of records) {
    const period = record.academicYear + " · " + record.semester;
    if (!periods.has(period)) periods.set(period, record);
  }
  const trend = [...periods.entries()].sort(([a], [b]) => a.localeCompare(b));
  const courses = latest?.courseAttendance ?? [];

  function openForm() {
    setNotice("");
    setEditing(true);
    window.scrollTo(0, 0);
  }

  function changeSession(active: boolean) {
    try {
      if (active) sessionStorage.setItem(sessionKey, "active");
      else sessionStorage.removeItem(sessionKey);
    } catch {
      // The demo can still be used until this page is reloaded.
    }
    setSignedIn(active);
    setEditing(false);
    setNotice("");
    if (window.location.hash)
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search
      );
    window.scrollTo(0, 0);
  }

  if (!signedIn) {
    return (
      <MotionConfig reducedMotion="user">
        <main className="student-signin">
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <GraduationCap size={32} aria-hidden="true" />
            <h1>Student portal</h1>
            <p>
              Open your academic overview to review results or enter semester
              details.
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => changeSession(true)}
            >
              Sign in as Demo Student
            </motion.button>
            <small>Local preview · No account required</small>
          </motion.section>
        </main>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="student-workspace">
        <aside className="student-sidebar" aria-label="Student workspace">
          <a href="/" className="student-brand">
            <GraduationCap size={23} />
            <span>
              Academic Portal<small>Student workspace</small>
            </span>
          </a>
          <nav aria-label="Dashboard sections">
            <a href={editing ? "/student-preview#overview" : "#overview"}>
              <LayoutDashboard size={18} /> Overview
            </a>
            <a href={editing ? "/student-preview#courses" : "#courses"}>
              <BookOpen size={18} /> Courses
            </a>
            <a href={editing ? "/student-preview#history" : "#history"}>
              <ClipboardList size={18} /> Submissions
            </a>
          </nav>
          <div className="student-sidebar-profile">
            <span>DS</span>
            <div>
              {profile.fullName}
              <small>{profile.studentId}</small>
            </div>
          </div>
        </aside>
        <div className="student-workspace-main">
          <div className="student-session-toolbar">
            <span>{profile.fullName}</span>
            <button type="button" onClick={() => changeSession(false)}>
              Sign out
            </button>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            {editing ? (
              <motion.div
                key="form"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                <div className="student-form-toolbar">
                  <button type="button" onClick={() => setEditing(false)}>
                    <ArrowLeft size={17} /> Back to overview
                  </button>
                  <span>{academicYear}</span>
                </div>
                <Home
                  preview={{
                    profile,
                    separatePreviousResults: true,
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
                      setNotice(
                        "Current semester saved. You can now add earlier result sheets."
                      );
                      setEditing(false);
                      window.scrollTo(0, 0);
                    },
                  }}
                />
              </motion.div>
            ) : (
              <motion.main
                className="student-dashboard"
                key="overview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <header className="student-page-heading" id="overview">
                  <div>
                    <p>Student portal</p>
                    <h1>Academic overview</h1>
                  </div>
                  <span className="student-demo-label">Local preview</span>
                </header>
                {notice && (
                  <p className="student-notice" role="status">
                    {notice}{" "}
                    <a href="#previous-results">Go to previous results <ArrowDown size={16} aria-hidden="true" /></a>
                  </p>
                )}
                <section
                  className="student-hero"
                  aria-labelledby="welcome-heading"
                >
                  <div>
                    <h2 id="welcome-heading">Welcome, {profile.fullName}</h2>
                    <p>
                      Import a result sheet or enter your academic details
                      manually.
                    </p>
                    <form
                      onSubmit={e => {
                        e.preventDefault();
                        openForm();
                      }}
                    >
                      <label>
                        <CalendarDays size={17} /> Academic year
                        <input
                          value={academicYear}
                          onChange={e => setAcademicYear(e.target.value)}
                          pattern="[0-9]{4}/[0-9]{4}"
                          title="Use YYYY/YYYY"
                          required
                        />
                      </label>
                      {latest?.semester !== "Semester 1" && (
                        <motion.a
                          className="student-upload-action"
                          href="#previous-results"
                          whileTap={{ scale: 0.98 }}
                        >
                          <BookOpen size={18} /> Upload result PDF
                        </motion.a>
                      )}
                      <motion.button whileTap={{ scale: 0.98 }}>
                        <Plus size={18} />{" "}
                        {latest
                          ? "Update current semester"
                          : "Enter details manually"}
                      </motion.button>
                    </form>
                  </div>
                  <div className="student-advisor">
                    <GraduationCap size={23} />
                    <span>
                      Academic advisor<strong>{profile.studentAdvisor}</strong>
                    </span>
                  </div>
                </section>
                <section className="student-panel student-example-panel" aria-labelledby="student-example-heading">
                  <div>
                    <h2 id="student-example-heading">Try an example dashboard</h2>
                    <p>Explore charts and next steps with fictional records. Nothing is uploaded or saved by this example.</p>
                  </div>
                  <button className="aiu-primary-action" type="button" aria-expanded={showExample} aria-controls="student-example-content" onClick={() => setShowExample(value => !value)}>
                    {showExample ? "Hide example" : "Show fictional example"}
                  </button>
                </section>
                <div id="student-example-content" hidden={!showExample}>
                  {showExample && <StudentInsights courses={fictionalAttendance} results={fictionalResults} expectedSheets={3} />}
                </div>
                <dl className="student-kpis">
                  <div>
                    <dt>Latest reported period</dt>
                    <dd>{latest ? latest.semester : "Awaiting submission"}</dd>
                    <span>
                      {latest?.academicYear ?? "Save academic details to begin"}
                    </span>
                  </div>
                  <div>
                    <dt>GPA</dt>
                    <dd>{latest?.gpa?.toFixed(2) ?? "—"}</dd>
                    <span>Out of 4.00</span>
                  </div>
                  <div>
                    <dt>CGPA</dt>
                    <dd>{latest?.cgpa?.toFixed(2) ?? "—"}</dd>
                    <span>Out of 4.00</span>
                  </div>
                  <div>
                    <dt>Courses reported</dt>
                    <dd>{courses.length}</dd>
                    <span>From your latest submission</span>
                  </div>
                </dl>
                <PreviousResults
                  key={academicYear + (latest?.semester ?? "")}
                  year={academicYear}
                  semester={
                    latest?.academicYear === academicYear
                      ? latest.semester
                      : undefined
                  }
                />
                <div className="student-panels">
                  <section
                    className="student-panel"
                    aria-labelledby="progress-heading"
                  >
                    <h2 id="progress-heading">Academic progress</h2>
                    <p>Latest GPA and CGPA for each semester.</p>
                    {!trend.length && (
                      <div className="student-empty">
                        <GraduationCap size={25} />
                        <p>Results will appear after your first submission.</p>
                      </div>
                    )}
                    {trend.map(([period, record]) => (
                      <div className="student-trend" key={period}>
                        <h3>{period}</h3>
                        {(["gpa", "cgpa"] as const).map(metric => (
                          <div className="student-meter" key={metric}>
                            <span>{metric.toUpperCase()}</span>
                            <div aria-hidden="true">
                              <motion.i
                                initial={false}
                                animate={{
                                  width: (record[metric] ?? 0) * 25 + "%",
                                }}
                              />
                            </div>
                            <strong>{record[metric]?.toFixed(2) ?? "—"}</strong>
                          </div>
                        ))}
                      </div>
                    ))}
                  </section>
                  <section className="student-panel" id="courses">
                    <h2>Latest courses</h2>
                    <p>Attendance below 80% is flagged for review.</p>
                    {!courses.length && (
                      <div className="student-empty">
                        <BookOpen size={23} />
                        <p>Your reported courses will appear here.</p>
                      </div>
                    )}
                    {courses.map(course => (
                      <div className="student-course" key={course.courseCode}>
                        <div>
                          <strong>{course.courseName}</strong>
                          <small
                            className={
                              course.attendancePercentage !== null && course.attendancePercentage < 80
                                ? "student-low"
                                : ""
                            }
                          >
                            {course.attendancePercentage}% attendance
                            {course.attendancePercentage !== null && course.attendancePercentage < 80
                              ? " · Low attendance"
                              : ""}
                          </small>
                        </div>
                        {course.grade && (
                          <span className="student-grade">{course.grade}</span>
                        )}
                      </div>
                    ))}
                  </section>
                </div>
                <section className="student-panel student-history" id="history">
                  <h2>Submission history</h2>
                  {!records.length && <p>No submissions yet.</p>}
                  {records.map(record => (
                    <details key={record.id}>
                      <summary>
                        <span>
                          <strong>
                            {record.academicYear} · {record.semester}
                          </strong>
                          <small>
                            {new Date(record.savedAt).toLocaleDateString()}
                          </small>
                        </span>
                        <ArrowDownRight size={18} />
                      </summary>
                      <p>
                        GPA {record.gpa?.toFixed(2) ?? "unreported"} · CGPA{" "}
                        {record.cgpa?.toFixed(2) ?? "unreported"}
                      </p>
                      <ul>
                        {record.courseAttendance.map(course => (
                          <li key={course.courseCode}>
                            {course.courseName} ·{" "}
                            {course.grade && course.grade + " · "}
                            {course.attendancePercentage}%
                          </li>
                        ))}
                      </ul>
                      {!!record.previousGrades.length && (
                        <>
                          <h3>Previous grades</h3>
                          <ul>
                            {record.previousGrades.map(grade => (
                              <li key={grade.semester + grade.courseCode}>
                                {grade.semester} · {grade.courseCode} ·{" "}
                                {grade.grade}
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </details>
                  ))}
                </section>
                <footer className="student-footer">
                  <span>Fictional data is saved in this browser.</span>
                  <a href="/advisor">
                    Advisor portal <ArrowUpRight size={14} />
                  </a>
                </footer>
              </motion.main>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
