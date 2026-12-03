import {Directory} from "@/components/Directory";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { formatIntake, intakeList, type CourseAttendanceEntry } from "@shared/courses";
import { useQueryClient } from "@tanstack/react-query";

import { Lock, LogOut, Download, Users, BookOpen, AlertCircle, Trash2, Trash, X, Search, ChevronDown, ChevronUp } from "lucide-react";

function csvCell(value: string | number | null) {
  let text = String(value ?? "");
  if (typeof value === "string" && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text)) {
    text = "'" + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}

type Submission = {
  id: number;
  fullName: string;
  studentId: string;
  studentAdvisor: string | null;
  intakeYear: typeof intakeList[number];
  semester: string | null;
  courseAttendance: CourseAttendanceEntry[];
  gpa: string | null;
  cgpa: string | null;
  createdAt: Date | string;
};

export default function Admin() {
  const [password, setPassword] = useState("");
  const [inputPw, setInputPw] = useState("");
  const [loginError, setLoginError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [filterSemester, setFilterSemester] = useState("");

  const [filterIntake, setFilterIntake] = useState("");
  const queryClient = useQueryClient();

  const isLoggedIn = password.length > 0;
  const utils = trpc.useUtils();

  const login = trpc.admin.login.useMutation({
    onSuccess: () => { setPassword(inputPw); setInputPw(""); setLoginError(""); },
    onError: (err) => setLoginError(err.message),
  });

  const { data: rawSubmissions, isLoading, error } = trpc.admin.getSubmissions.useQuery(
    { password },
    { enabled: isLoggedIn, retry: false }
  );

  const submissions = (rawSubmissions as Submission[] | undefined);

  const deleteMutation = trpc.admin.deleteSubmission.useMutation({
    onSuccess: () => { utils.admin.getSubmissions.invalidate(); setConfirmDeleteId(null); },
  });

  const deleteAllMutation = trpc.admin.deleteAll.useMutation({
    onSuccess: () => { utils.admin.getSubmissions.invalidate(); setConfirmDeleteAll(false); },
  });

  const handleLogout = () => {
    setPassword("");
    setInputPw("");
    setConfirmDeleteAll(false);
    setConfirmDeleteId(null);
    setExpandedId(null);
    queryClient.clear();
  };

  const handleExportCSV = () => {
    if (!filtered.length) return;
    const maxCourses = Math.max(...filtered.map(s => s.courseAttendance?.length ?? 0));
    const courseHeaders = Array.from({ length: maxCourses }, (_, i) =>
      [`Course ${i + 1} Code`, `Course ${i + 1} Name`, `Course ${i + 1} Attendance (%)`, `Course ${i + 1} Grade`]
    ).flat();
    const headers = ["#", "Full Name", "Student ID", "Intake Year", "Semester", ...courseHeaders, "GPA", "CGPA", "Submitted At", "Student Advisor"];
    const rows = filtered.map((s, i) => {
      const ca = s.courseAttendance ?? [];
      const courseCols = Array.from({ length: maxCourses }, (_, ci) => {
        const c = ca[ci];
        return c ? [c.courseCode, c.courseName, c.attendancePercentage, c.grade ?? ""] : ["", "", "", ""];
      }).flat();
      return [i + 1, s.fullName, s.studentId, formatIntake(s.intakeYear), s.semester,
        ...courseCols, s.gpa ?? "", s.cgpa ?? "", new Date(s.createdAt).toISOString(), s.studentAdvisor];
    });
    const csv = [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aiu-data-collection-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  // Filter logic
  const semesterLabel = (semester: string | null) => semester ?? "Unrecorded";
  const filtered = submissions?.filter(s => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || s.fullName.toLowerCase().includes(q) || s.studentId.toLowerCase().includes(q);
    const matchSemester = !filterSemester || semesterLabel(s.semester) === filterSemester;
    return matchSearch && matchSemester && (!filterIntake || s.intakeYear === filterIntake);
  }) ?? [];

  const semesterOptions = [...new Set(submissions?.map(s => semesterLabel(s.semester)) ?? [])].sort();

  // ── Login ──
  if (!isLoggedIn) {
    return (
      <main className="admin-shell">
        <div className="admin-login-card">
          <div className="admin-login-icon"><Lock size={22} /></div>
          <h1>Admin access</h1>
          <p>Enter the admin password to manage submissions.</p>
          <form onSubmit={e => { e.preventDefault(); login.mutate({ password: inputPw }); }} className="admin-login-form">
            <input type="password" aria-label="Admin password" autoComplete="current-password" placeholder="Password" value={inputPw}
              onChange={e => { setInputPw(e.target.value); setLoginError(""); }} autoFocus required />
            {loginError && <p className="admin-error"><AlertCircle size={13} /> {loginError}</p>}
            <button type="submit" disabled={login.isPending || !inputPw}>
              {login.isPending ? "Checking…" : "Sign in"}
            </button>
          </form>
          <a href="/" className="admin-back-link">← Back to form</a>
        </div>
      </main>
    );
  }

  // ── Dashboard ──
  return (
    <main className="admin-shell">

      {/* Topbar */}
      <div className="admin-topbar">
        <div className="admin-brand">
          <img src="/aiu-official-logo-trim.png" alt="AIU" className="admin-logo" />
          <div>
            <strong>Data Collection Admin</strong>
            <span>AIU · Academic Research</span>
          </div>
        </div>
        <div className="admin-topbar-actions">
          <button className="admin-export-btn" onClick={handleExportCSV} disabled={!filtered.length}>
            <Download size={15} /> Export shown ({filtered.length})
          </button>
          <button className="admin-delete-all-btn" onClick={() => setConfirmDeleteAll(true)} disabled={!submissions?.length}>
            <Trash size={15} /> Delete all
          </button>
          <button className="admin-logout-btn" onClick={handleLogout}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </div>

      <Directory password={password}/>
      {/* Stats row */}
      <div className="admin-stats">
        <div className="admin-stat-card">
          <div className="admin-stat-icon"><Users size={18} /></div>
          <div>
            <span className="admin-stat-value">{submissions?.length ?? "—"}</span>
            <span className="admin-stat-label">Total submissions</span>
          </div>
        </div>
      </div>

      {/* Delete all confirm */}
      {confirmDeleteAll && (
        <div className="admin-confirm-bar">
          <AlertCircle size={15} />
          <span>Delete <strong>all {submissions?.length} submissions</strong>? This cannot be undone.</span>
          <button className="admin-confirm-yes" onClick={() => deleteAllMutation.mutate({ password })} disabled={deleteAllMutation.isPending}>
            {deleteAllMutation.isPending ? "Deleting…" : "Yes, delete all"}
          </button>
          <button className="admin-confirm-no" onClick={() => setConfirmDeleteAll(false)}>Cancel</button>
        </div>
      )}

      {/* Search + filter */}
      {submissions && submissions.length > 0 && (
        <div className="admin-toolbar">
          <div className="admin-search-wrap">
            <Search size={14} className="admin-search-icon" />
            <input
              className="admin-search"
              type="search"
              aria-label="Search by name or student ID"
              placeholder="Search by name or student ID…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <select
            className="admin-filter-select"
            aria-label="Filter by semester"
            value={filterSemester}
            onChange={e => setFilterSemester(e.target.value)}
          >
            <option value="">All semesters</option>
            {semesterOptions.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            className="admin-filter-select"
            aria-label="Filter by intake"
            value={filterIntake}
            onChange={e => setFilterIntake(e.target.value)}
          >
            <option value="">All intakes</option>
            {intakeList.map(intake => <option key={intake} value={intake}>{formatIntake(intake)}</option>)}
          </select>
          {(search || filterSemester || filterIntake) && (
            <button className="admin-clear-filter" onClick={() => { setSearch(""); setFilterSemester(""); setFilterIntake(""); }}>
              <X size={13} /> Clear
            </button>
          )}
          <span className="admin-result-count" aria-live="polite">{filtered.length} of {submissions.length} shown</span>
        </div>
      )}

      {isLoading && <p className="admin-loading">Loading submissions…</p>}
      {error && <p className="admin-error-block"><AlertCircle size={14} /> Could not load submissions.</p>}
      {submissions?.length === 0 && <p className="admin-empty">No submissions yet.</p>}

      {!!submissions?.length && filtered.length === 0 && <p className="admin-empty">No submissions match your filters.</p>}

      {/* Cards */}
      <div className="admin-cards">
        {filtered.map(s => {
          const courses = s.courseAttendance ?? [];
          const isExpanded = expandedId === s.id;

          return (
            <div key={s.id} className="admin-card">
              {/* Card header */}
              <div className="admin-card-header">
                <div className="admin-card-avatar">{s.fullName.charAt(0).toUpperCase()}</div>
                <div className="admin-card-identity">
                  <strong>{s.fullName}</strong>
                  <span>{s.studentId}</span>
                  <span>Advisor: {s.studentAdvisor ?? "Unrecorded"}</span>
                </div>
                <div className="admin-card-badges">
                  <span className="admin-badge admin-badge-intake">{formatIntake(s.intakeYear)}</span>
                  <span className="admin-badge admin-badge-semester">{semesterLabel(s.semester)}</span>
                </div>
                <div className="admin-card-actions">
                  {confirmDeleteId === s.id ? (
                    <>
                      <button className="admin-action-confirm-del"
                        onClick={() => deleteMutation.mutate({ password, id: s.id })}
                        disabled={deleteMutation.isPending}>
                        {deleteMutation.isPending ? "…" : "Confirm delete"}
                      </button>
                      <button className="admin-action-cancel" onClick={() => setConfirmDeleteId(null)}><X size={13} /></button>
                    </>
                  ) : (
                    <button className="admin-action-delete" onClick={() => setConfirmDeleteId(s.id)} title="Delete">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* GPA row */}
              <div className="admin-card-gpa-row">
                <div className="admin-card-gpa-item">
                  <span className="admin-card-gpa-label">GPA</span>
                  <span className="admin-card-gpa-value">{s.gpa ?? "—"}</span>
                </div>
                <div className="admin-card-gpa-divider" />
                <div className="admin-card-gpa-item">
                  <span className="admin-card-gpa-label">CGPA</span>
                  <span className="admin-card-gpa-value">{s.cgpa ?? "—"}</span>
                </div>
                <div className="admin-card-gpa-divider" />
                <div className="admin-card-gpa-item">
                  <span className="admin-card-gpa-label">Submitted</span>
                  <span className="admin-card-gpa-value">{new Date(s.createdAt).toLocaleDateString()}</span>
                </div>
              </div>

              {/* Course toggle */}
              <button
                className="admin-card-course-toggle"
                onClick={() => setExpandedId(isExpanded ? null : s.id)}
              >
                <BookOpen size={13} />
                <span>{courses.length} registered course{courses.length !== 1 ? "s" : ""}</span>
                {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              {/* Course table */}
              {isExpanded && (
                <div className="admin-card-courses">
                  <table className="admin-courses-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Course Code</th>
                        <th>Course Name</th>
                        <th>Grade</th><th>Attendance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {courses.map((c, ci) => (
                        <tr key={ci}>
                          <td className="admin-td-num">{ci + 1}</td>
                          <td className="admin-td-mono">{c.courseCode}</td>
                          <td>{c.courseName}</td>
                          <td>{c.grade ?? "—"}</td><td className="admin-td-pct"><strong>{c.attendancePercentage}%</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
