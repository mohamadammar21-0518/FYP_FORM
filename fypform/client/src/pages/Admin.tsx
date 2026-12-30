import { RiskOverview } from "./RiskOverview";
import DataTable from "@/components/DataTable";
import { Directory } from "@/components/Directory";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import { trpc } from "@/lib/trpc";
import { formatIntake, intakeList, type CourseAttendanceEntry } from "@shared/courses";
import { lazy, Suspense } from "react";
const Analytics = lazy(() => import("./Analytics"));


import { Download, Users, BookOpen, AlertCircle, Trash2, Trash, X, Search, ChevronDown, ChevronUp, Eye, Pencil, Check, Plus, Minus } from "lucide-react";
import type { CurrentSemester, PreviousResult } from "@shared/studentPortal";
import "./admin-console.css";
import { WorkspaceGuide } from "@/components/WorkspaceGuide";

function csvCell(value: string | number | null) {
  let text = String(value ?? "");
  if (typeof value === "string" && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text)) {
    text = "'" + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}

type Submission = {
  school?: string | null;
  programme?: string | null;
  previousGrades?: unknown;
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

type PortalRecordEdit =
  | { kind: "current"; clerkUserId: string; period: "current"; data: CurrentSemester }
  | { kind: "previous"; clerkUserId: string; period: string; data: PreviousResult };

export default function Admin() {
  return <MotionConfig reducedMotion="user"><AdminDashboard /></MotionConfig>;
}

function AdminDashboard() {
  const reduceMotion = useReducedMotion();
  const [area, setArea] = useState<"overview" | "directory" | "records" | "submissions" | "follow-ups" | "analytics">("overview");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [filterSemester, setFilterSemester] = useState("");

  const [filterIntake, setFilterIntake] = useState("");
  const [recordSearch, setRecordSearch] = useState("");
  const [recordDialog, setRecordDialog] = useState<{ record: PortalRecordEdit; mode: "view" | "edit" } | null>(null);
  const [confirmation,setConfirmation]=useState("");
  const [confirmDeleteRecord, setConfirmDeleteRecord] = useState<PortalRecordEdit | null>(null);
  const utils = trpc.useUtils();
  const { data: rawSubmissions, isLoading, error } = trpc.admin.getSubmissions.useQuery(undefined, { retry: false });
  const overview = trpc.admin.overview.useQuery(undefined, { enabled: area === "overview", retry: false });
  const portalRecords = trpc.admin.portalRecords.useQuery(undefined, { enabled: area === "records", retry: false });
  const followUps = trpc.admin.followUps.useQuery(undefined, { enabled: area === "follow-ups", retry: false });
  const updatePortalRecord = trpc.admin.updatePortalRecord.useMutation({ onSuccess: async () => {
    await Promise.all([utils.admin.portalRecords.invalidate(), utils.admin.overview.invalidate()]);
    setRecordDialog(null);
    toast.success("Record updated successfully.");
  }});
  const deletePortalRecord = trpc.admin.deletePortalRecord.useMutation({ onSuccess: async () => {
    await Promise.all([utils.admin.portalRecords.invalidate(), utils.admin.overview.invalidate()]);
    setConfirmDeleteRecord(null); setRecordDialog(null);
    toast.success("Record deleted.");
  }});
  const submissions = (rawSubmissions as Submission[] | undefined);

  useEffect(() => {
    if (!confirmDeleteRecord) setConfirmation("");
    if (!recordDialog && !confirmDeleteRecord) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>(confirmDeleteRecord ? '[role="alertdialog"]' : '[role="dialog"]');
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]') ?? []);
    focusable()[0]?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !updatePortalRecord.isPending && !deletePortalRecord.isPending) {
        if (confirmDeleteRecord) setConfirmDeleteRecord(null); else setRecordDialog(null);
      }
      if (event.key === "Tab") {
        const elements = focusable();
        const first = elements[0], last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener("keydown", handleKey); previouslyFocused?.focus(); };
  }, [recordDialog, confirmDeleteRecord, updatePortalRecord.isPending, deletePortalRecord.isPending]);

  const deleteMutation = trpc.admin.deleteSubmission.useMutation({
    onSuccess: () => { utils.admin.getSubmissions.invalidate(); utils.admin.overview.invalidate(); setConfirmDeleteId(null); toast.success("Submission deleted."); },
  });

  const deleteAllMutation = trpc.admin.deleteAll.useMutation({
    onSuccess: () => { utils.admin.getSubmissions.invalidate(); utils.admin.overview.invalidate(); setConfirmDeleteAll(false); toast.success("Submissions deleted."); },
  });

  const handleExportCSV = () => {
    if (!filtered.length) return;
    const maxCourses = Math.max(...filtered.map(s => s.courseAttendance?.length ?? 0));
    const courseHeaders = Array.from({ length: maxCourses }, (_, i) =>
      [`Course ${i + 1} Code`, `Course ${i + 1} Name`, `Course ${i + 1} Attendance (%)`, `Course ${i + 1} Grade`]
    ).flat();
    const headers = ["#", "Full Name", "Student ID", "School", "Programme", "Previous Grades", "Intake Year", "Semester", ...courseHeaders, "GPA", "CGPA", "Submitted At", "Student Advisor"];
    const rows = filtered.map((s, i) => {
      const ca = s.courseAttendance ?? [];
      const courseCols = Array.from({ length: maxCourses }, (_, ci) => {
        const c = ca[ci];
        return c ? [c.courseCode, c.courseName, c.attendancePercentage, c.grade ?? ""] : ["", "", "", ""];
      }).flat();
      return [i + 1, s.fullName, s.studentId, s.school ?? "", s.programme ?? "", JSON.stringify(s.previousGrades ?? []), formatIntake(s.intakeYear), s.semester,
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
  // ── Dashboard ──
  if (error) return <main className="admin-shell"><p role="alert">{error.message}</p></main>;
  return (
    <motion.main className="admin-shell admin-console"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <header className="admin-console-header">
        <img src="/aiu-official-logo-trim.png" alt="" width={52} height={52} />
        <div><p>Albukhary International University</p><h1>System administration</h1></div>
        {area === "submissions" && <div className="admin-topbar-actions">
          <button className="admin-export-btn" onClick={handleExportCSV} disabled={!filtered.length}>
            <Download size={15} /> Export shown ({filtered.length})
          </button>
        </div>}
      </header>
      <nav className="admin-console-nav" aria-label="Admin dashboard sections">
        {([
          ["overview", "Overview"], ["directory", "People & assignments"], ["records", "Student records"],
          ["submissions", "Attendance submissions"], ["follow-ups", "Advising activity"], ["analytics", "Analytics"],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={area === id} onClick={() => setArea(id)}>{label}</button>
        ))}
      </nav>
      <motion.div className="admin-console-content" key={area}
        initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
      {area==="overview"&&<RiskOverview admin/>}
        {area === "overview" && <section aria-labelledby="admin-overview-title">
        <h2 id="admin-overview-title">System overview</h2>
        <WorkspaceGuide title="Manage your university workspace" description="Keep people, academic records, and advising activity connected."
          steps={[
            { title: "People & assignments", description: "Enroll students and advisors, link verified accounts, and manage assignments.", action: () => setArea("directory") },
            { title: "Academic records", description: "Read student profiles, correct saved course details, and manage result sheets.", action: () => setArea("records") },
            { title: "Advising activity", description: "Track open follow-ups and their due dates across the university.", action: () => setArea("follow-ups") },
          ]} />
        {overview.isLoading && <p role="status">Loading system totals…</p>}
        {overview.error && <p role="alert">{overview.error.message}</p>}
        {overview.data && <>
          <div className="admin-console-metrics">
            <button onClick={() => setArea("directory")}><Users size={20} aria-hidden="true" /><strong>{overview.data.roster}</strong> Students on roster</button>
            <button onClick={() => setArea("directory")}><strong>{overview.data.advisors}</strong> Advisors</button>
            <button onClick={() => setArea("records")}><strong>{overview.data.current}</strong> Current student records</button>
            <button onClick={() => setArea("records")}><strong>{overview.data.results}</strong> Saved result sheets</button>
            <button onClick={() => setArea("follow-ups")}><strong>{overview.data.openFollowUps}</strong> Open follow-ups</button>
          </div>
          <section className="admin-console-task admin-coverage" aria-labelledby="admin-coverage-heading">
            <h3 id="admin-coverage-heading">Student record linking</h3>
            <p>Current student records linked to a roster entry. Linking makes records available to the assigned advisor.</p>
            {overview.data.current ? <><div className="admin-coverage-label"><strong>{overview.data.current - overview.data.unlinked} linked</strong><span>{overview.data.unlinked} need review · {overview.data.current} total</span></div>
              <div className="admin-coverage-track" role="meter" aria-label="Current student records linked to the roster" aria-valuemin={0} aria-valuemax={overview.data.current} aria-valuenow={overview.data.current - overview.data.unlinked}><motion.span initial={reduceMotion ? false : { width: 0 }} animate={{ width: `${(overview.data.current - overview.data.unlinked) / overview.data.current * 100}%` }} /></div></> : <p>No current student records have been saved yet.</p>}
          </section>
          <section className="admin-console-task">
            <h3>Roster links to review</h3>
            <p>{overview.data.unlinked
              ? overview.data.unlinked + " current student records have no verified roster link."
              : "All current student records have a verified roster link."}</p>
            {!!overview.data.unlinked && <button onClick={() => setArea("records")}>Review student records</button>}
          </section>
        </>}
      </section>}
      {area === "directory" && <section><h2>People and assignments</h2><Directory /></section>}
      {area === "records" && <section>
        <h2>Student portal records</h2>
        <p className="admin-records-intro">Review each student’s current profile and saved semester results. Use the record actions to inspect, correct, or remove a saved entry.</p>
        <label className="admin-directory-search">Find a student record<input type="search" value={recordSearch} placeholder="Search student name, ID, or programme…" onChange={event => setRecordSearch(event.target.value)} /></label>
        {portalRecords.data && <p className="admin-record-count" role="status">{portalRecords.data.filter(row => `${row.current.fullName} ${row.current.studentId} ${row.current.programme}`.toLowerCase().includes(recordSearch.trim().toLowerCase())).length} of {portalRecords.data.length} student profiles shown</p>}
        {portalRecords.isLoading && <p role="status">Loading student records…</p>}
        {portalRecords.error && <p role="alert">{portalRecords.error.message}</p>}
        {portalRecords.data?.length === 0 && <p>No student portal records have been saved.</p>}
        {portalRecords.data?.filter(row => `${row.current.fullName} ${row.current.studentId} ${row.current.programme}`.toLowerCase().includes(recordSearch.trim().toLowerCase())).map(row => {
          const currentRecord: PortalRecordEdit = { kind: "current", clerkUserId: row.id, period: "current", data: row.current };
          return <article key={row.id} className="admin-console-record admin-student-record">
            <div className="admin-student-record-head">
              <div><span className="admin-record-eyebrow">STUDENT PROFILE</span><h3>{row.current.fullName}</h3>
                <p>{row.current.studentId} <span aria-hidden="true">·</span> {row.current.programme}</p></div>
              <span className={"admin-record-status " + (row.linked ? "is-linked" : "is-unlinked")}>{row.linked ? "Roster linked" : "Link needed"}</span>
            </div>
            <div className="admin-record-summary">
              <span><small>Current semester</small><strong>{row.current.semester}</strong></span>
              <span><small>GPA / CGPA</small><strong>{row.current.gpa ?? "—"} / {row.current.cgpa ?? "—"}</strong></span>
              <span><small>Courses</small><strong>{row.current.courseAttendance.length}</strong></span>
              <span><small>Saved</small><strong>{new Date(row.updatedAt).toLocaleDateString()}</strong></span>
            </div>
            <div className="admin-record-actions">
              <button type="button" onClick={() => setRecordDialog({ record: currentRecord, mode: "view" })}><Eye size={15}/> Read profile</button>
              <button type="button" onClick={() => setRecordDialog({ record: currentRecord, mode: "edit" })}><Pencil size={15}/> Edit profile</button>
              <button type="button" className="is-danger" onClick={() => setConfirmDeleteRecord(currentRecord)}><Trash2 size={15}/> Delete profile</button>
            </div>
            <div className="admin-previous-records">
              <h4>Previous semester results <span>{row.results.length}</span></h4>
              {!row.results.length && <p>No previous result sheets saved.</p>}
              {row.results.map(result => {
                const previousRecord: PortalRecordEdit = { kind: "previous", clerkUserId: row.id, period: result.period, data: result.data };
                return <div className="admin-result-row" key={result.period}>
                  <div><strong>{result.period}</strong><span>{result.data.courses.length} courses · GPA {result.data.gpa || "—"} · CGPA {result.data.cgpa || "—"}</span></div>
                  <div className="admin-record-actions compact">
                    <button type="button" aria-label={`Read ${result.period}`} onClick={() => setRecordDialog({ record: previousRecord, mode: "view" })}><Eye size={15}/> Read</button>
                    <button type="button" aria-label={`Edit ${result.period}`} onClick={() => setRecordDialog({ record: previousRecord, mode: "edit" })}><Pencil size={15}/> Edit</button>
                    <button type="button" className="is-danger" aria-label={`Delete ${result.period}`} onClick={() => setConfirmDeleteRecord(previousRecord)}><Trash2 size={15}/> Delete</button>
                  </div>
                </div>;
              })}
            </div>
          </article>;
        })}
        {recordDialog && <PortalRecordDialog key={recordDialog.record.period + recordDialog.mode}
          record={recordDialog.record}
          mode={recordDialog.mode}
          isSaving={updatePortalRecord.isPending}
          error={updatePortalRecord.error?.message}
          onClose={() => { setRecordDialog(null); updatePortalRecord.reset(); }}
          onEdit={() => setRecordDialog({ ...recordDialog, mode: "edit" })}
          onDelete={() => setConfirmDeleteRecord(recordDialog.record)}
          onSave={data => {
            const record = recordDialog.record;
            if (record.kind === "current") updatePortalRecord.mutate({ kind: "current", clerkUserId: record.clerkUserId, data: data as CurrentSemester });
            else updatePortalRecord.mutate({ kind: "previous", clerkUserId: record.clerkUserId, period: record.period, data: data as PreviousResult });
          }}
        />}
        {confirmDeleteRecord && <div className="admin-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setConfirmDeleteRecord(null); }}>
          <section className="admin-record-dialog admin-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-record-title" aria-describedby="delete-record-description">
            <button className="admin-dialog-close" aria-label="Close" onClick={() => setConfirmDeleteRecord(null)}><X size={18}/></button>
            <span className="admin-delete-icon"><Trash2 size={20}/></span><h3 id="delete-record-title">Delete this saved record?</h3>
            <label>Type DELETE to confirm<input value={confirmation} onChange={event=>setConfirmation(event.target.value)} /></label><p id="delete-record-description">This permanently removes <strong>{confirmDeleteRecord.period === "current" ? "the current student profile" : confirmDeleteRecord.period}</strong>. The change cannot be undone.</p>
            {deletePortalRecord.error && <p role="alert">{deletePortalRecord.error.message}</p>}
            <div className="admin-dialog-actions"><button type="button" onClick={() => setConfirmDeleteRecord(null)}>Keep record</button>
              <button type="button" className="is-danger" disabled={confirmation!=="DELETE"||deletePortalRecord.isPending} onClick={() => deletePortalRecord.mutate({ clerkUserId: confirmDeleteRecord.clerkUserId, period: confirmDeleteRecord.period })}>{deletePortalRecord.isPending ? "Deleting…" : "Delete record"}</button></div>
          </section>
        </div>}
      </section>}
      {area === "follow-ups" && <section>
        <h2>Advising activity</h2>
        {followUps.isLoading && <p role="status">Loading advising activity…</p>}
        {followUps.error && <p role="alert">{followUps.error.message}</p>}
        {followUps.data?.length === 0 && <p>No advising follow-ups have been recorded.</p>}
        {!!followUps.data?.length && <div className="admin-console-table"><DataTable>
          <thead><tr>{["Student", "Advisor", "Meeting", "Due", "Status", "Visibility"].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{followUps.data.map(row => <tr key={row.id}>
            <td>{row.studentName}</td><td>{row.advisorName}</td><td>{row.date}</td><td>{row.dueDate ?? "—"}</td>
            <td>{row.completedAt ? "Complete" : "Open"}</td><td>{row.shared ? "Shared" : "Advisor only"}</td>
          </tr>)}</tbody>
        </DataTable></div>}
      </section>}
      {area === "submissions" && <>
      <section id="admin-submissions" className="admin-submission-heading">
        <div className="advisor-section-heading">
          <h2>Attendance submissions</h2>
          <button className="admin-delete-all-btn" onClick={() => setConfirmDeleteAll(true)} disabled={!submissions?.length}>
            <Trash size={15} /> Delete all
          </button>
        </div>
      </section>

      {/* Delete all confirm */}
      {confirmDeleteAll && (
        <div className="admin-confirm-bar">
          <AlertCircle size={15} />
          <span>Delete <strong>all {submissions?.length} submissions</strong>? This cannot be undone.</span>
          <button className="admin-confirm-yes" onClick={() => deleteAllMutation.mutate()} disabled={deleteAllMutation.isPending}>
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
      {(deleteMutation.error || deleteAllMutation.error) && <p role="alert">Could not delete the selected submissions. Try again.</p>}
      {submissions?.length === 0 && <p className="admin-empty">No submissions yet.</p>}

      {!!submissions?.length && filtered.length === 0 && <p className="admin-empty">No submissions match your filters.</p>}

      {/* Cards */}
      <div className="admin-cards">
        {filtered.map(s => {
          const courses = s.courseAttendance ?? [];
          const isExpanded = expandedId === s.id;

          return (
            <motion.div key={s.id} className="admin-card" layout={!reduceMotion}>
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
                        onClick={() => deleteMutation.mutate({ id: s.id })}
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
                  <DataTable className="admin-courses-table">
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
                          <td>{c.grade ?? "—"}</td><td className="admin-td-pct"><strong>{c.attendancePercentage === null ? "Not reported" : `${c.attendancePercentage}%`}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </DataTable>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
      </>}
      {area === "analytics" && <AnalyticsPanel />}
      </motion.div>
    </motion.main>
  );
}

function AnalyticsPanel() {
  return (
    <Suspense fallback={<div style={{ padding: 32, color: "#64748b" }}>Loading analytics…</div>}>
      <Analytics />
    </Suspense>
  );
}

function PortalRecordDialog({
  record, mode, isSaving, error, onClose, onEdit, onDelete, onSave,
}: {
  record: PortalRecordEdit;
  mode: "view" | "edit";
  isSaving: boolean;
  error?: string;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSave: (data: CurrentSemester | PreviousResult) => void;
}) {
  const [data, setData] = useState<CurrentSemester | PreviousResult>(() => structuredClone(record.data));
  const current = record.kind === "current";
  const title = current ? "Current student profile" : record.period;
  const field = (label: string, key: keyof CurrentSemester | keyof PreviousResult, type = "text") => (
    <label className="admin-edit-field" key={String(key)}><span>{label}</span>
      <input type={type} value={String((data as Record<string, unknown>)[key as string] ?? "")} disabled={mode === "view"}
        min={type === "number" ? 0 : undefined} max={type === "number" ? 4 : undefined} step={type === "number" ? "0.01" : undefined}
        onChange={event => setData({ ...data, [key]: type === "number" ? (event.target.value ? Number(event.target.value) : null) : event.target.value } as CurrentSemester | PreviousResult)} />
    </label>
  );
  const courseList = (data as CurrentSemester).courseAttendance ?? (data as PreviousResult).courses;
  const setCourseField = (index: number, key: string, value: string) => {
    const updated = courseList.map(course => ({ ...course }));
    const course = updated[index] as Record<string, unknown>;
    course[key] = key === "attendancePercentage" ? (value === "" ? null : Number(value)) : key === "grade" && current && !value ? undefined : value;
    setData(current ? { ...(data as CurrentSemester), courseAttendance: updated as CurrentSemester["courseAttendance"] }
      : { ...(data as PreviousResult), courses: updated as unknown as PreviousResult["courses"] });
  };
  const removeCourse = (index: number) => {
    const updated = courseList.filter((_, i) => i !== index);
    setData(current ? { ...(data as CurrentSemester), courseAttendance: updated as CurrentSemester["courseAttendance"] }
      : { ...(data as PreviousResult), courses: updated as unknown as PreviousResult["courses"] });
  };
  const addCourse = () => {
    if (current) setData({ ...(data as CurrentSemester), courseAttendance: [...(data as CurrentSemester).courseAttendance, { courseCode: "", courseName: "", attendancePercentage: null }] });
    else setData({ ...(data as PreviousResult), courses: [...(data as PreviousResult).courses, { code: "", name: "", grade: "" }] });
  };

  return <div className="admin-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="admin-record-dialog" role="dialog" aria-modal="true" aria-labelledby="record-dialog-title">
      <button className="admin-dialog-close" aria-label="Close" onClick={onClose}><X size={18}/></button>
      <div className="admin-dialog-heading"><span className="admin-record-eyebrow">{mode === "edit" ? "RECORD MANAGEMENT" : "STUDENT RECORD"}</span>
        <h3 id="record-dialog-title">{mode === "edit" ? `Edit ${title}` : title}</h3>
        <p>{record.kind === "current" ? `${record.data.fullName} · ${record.data.studentId}` : `Academic result · ${record.period}`}</p></div>
      <div className="admin-dialog-body">
        {current ? <div className="admin-edit-grid">
          {field("Full name", "fullName")}{field("Student ID", "studentId")}{field("Advisor", "studentAdvisor")}
          {field("Intake year", "intakeYear")}{field("Semester", "semester")}{field("School", "school")}{field("Programme", "programme")}
          {field("GPA", "gpa", "number")}{field("CGPA", "cgpa", "number")}
        </div> : <div className="admin-edit-grid">
          {field("Student name on sheet", "studentName")}{field("Student ID on sheet", "studentId")}{field("School", "school")}
          {field("Programme", "programme")}{field("Academic session", "academicSession")}{field("Semester on sheet", "semester")}
          {field("Registered units", "registeredUnits")}{field("Counted credits", "countedCredits")}{field("Cumulative credits", "cumulativeCredits")}
          {field("GPA", "gpa")}{field("CGPA", "cgpa")}
        </div>}
        <div className="admin-edit-courses-heading"><div><h4>Courses</h4><p>Course data is saved with this record.</p></div>
          {mode === "edit" && <button type="button" onClick={addCourse}><Plus size={15}/> Add course</button>}</div>
        <div className="admin-edit-course-list">
          {courseList.map((course, index) => {
            const item = course as Record<string, unknown>;
            return <div className="admin-edit-course" key={index}>
              {current ? <><label><span>Course code</span><input value={String(item.courseCode ?? "")} disabled={mode === "view"} onChange={e => setCourseField(index, "courseCode", e.target.value.toUpperCase())}/></label>
                <label><span>Course name</span><input value={String(item.courseName ?? "")} disabled={mode === "view"} onChange={e => setCourseField(index, "courseName", e.target.value)}/></label>
                <label><span>Attendance %</span><input type="number" min="0" max="100" value={String(item.attendancePercentage ?? "")} disabled={mode === "view"} onChange={e => setCourseField(index, "attendancePercentage", e.target.value)}/></label>
                <label><span>Grade</span><input value={String(item.grade ?? "")} disabled={mode === "view"} onChange={e => setCourseField(index, "grade", e.target.value.toUpperCase())}/></label></>
                : <><label><span>Course code</span><input value={String(item.code ?? "")} disabled={mode === "view"} onChange={e => setCourseField(index, "code", e.target.value.toUpperCase())}/></label>
                  <label><span>Course name</span><input value={String(item.name ?? "")} disabled={mode === "view"} onChange={e => setCourseField(index, "name", e.target.value)}/></label>
                  <label><span>Grade</span><input value={String(item.grade ?? "")} disabled={mode === "view"} onChange={e => setCourseField(index, "grade", e.target.value.toUpperCase())}/></label>
                  <label><span>Credits</span><input value={String(item.credits ?? "")} disabled={mode === "view"} onChange={e => setCourseField(index, "credits", e.target.value)}/></label>
                  <label className="admin-edit-course-wide"><span>Remarks</span><input value={String(item.remarks ?? "")} disabled={mode === "view"} onChange={e => setCourseField(index, "remarks", e.target.value)}/></label></>}
              {mode === "edit" && <button type="button" className="admin-edit-remove" aria-label={`Remove course ${index + 1}`} onClick={() => removeCourse(index)}><Minus size={15}/></button>}
            </div>;
          })}
        </div>
      </div>
      {error && <p className="admin-dialog-error" role="alert">{error}</p>}
      <div className="admin-dialog-actions">
        {mode === "view" ? <><button type="button" className="is-danger" onClick={onDelete}><Trash2 size={15}/> Delete</button><button type="button" className="admin-primary-action" onClick={onEdit}><Pencil size={15}/> Edit record</button></>
          : <><button type="button" onClick={onClose}>Cancel</button><button type="button" className="admin-primary-action" disabled={isSaving} onClick={() => onSave(data)}><Check size={16}/>{isSaving ? "Saving…" : "Save changes"}</button></>}
      </div>
    </section>
  </div>;
}
