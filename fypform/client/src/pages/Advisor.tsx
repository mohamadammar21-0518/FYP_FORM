import {profileCountry} from "@shared/studentCountry";
import {AdvisorPreferences} from "./AdvisorPreferences";
import {AdvisorCalendar} from "./Consultations";
import Cohort from "./Cohort";
import { AdvisorDashboard } from "./AdvisorDashboard";
import { AdvisorReplay } from "./CfgsReplay";
import DataTable from "@/components/DataTable";
import { PlanAlerts } from "./AttendancePlanner";
import { SimulationAlerts } from "./AttendanceSimulation";
import { AdvisorProgress, AdvisorSupportQueue } from "./ProgressSupport";
import { useState } from "react";
import { SignOutButton } from "@clerk/react";
import { trpc } from "@/lib/trpc";
import { grades, courseList, formatIntake, semesterList } from "@shared/courses";
import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import { Activity, ArrowLeft, ArrowUpRight, ClipboardCheck, RefreshCw, Users, Sparkles, X } from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import "./advisor-workspace.css";
import { goToSection } from "@/components/WorkspaceGuide";
import { downloadAchievementEvidence } from "@/lib/achievementEvidence";
import { useMutation } from "@tanstack/react-query";
import { AIChatBox } from "@/components/AIChatBox";
import { AdvisorAnalytics } from "./AdvisorAnalytics";

function AdvisorAchievements({ studentId }: { studentId: string }) {
  const records = trpc.advising.sharedAchievements.useQuery(studentId);
  const { client } = trpc.useUtils();
  const download = useMutation({
    mutationFn: (id: number) => client.advising.achievementEvidence.query(id),
    onSuccess: downloadAchievementEvidence,
  });
  return <section id="advisor-achievements" aria-labelledby="advisor-achievement-heading">
    <h2 id="advisor-achievement-heading">Shared achievements</h2>
    <p>Review activities the student chose to share alongside their academic progress.</p>
    {records.isPending && <p role="status">Loading achievements…</p>}
    {records.isError && <p role="alert">Couldn’t load achievements. <button type="button" onClick={() => void records.refetch()}>Try again</button></p>}
    {records.data?.length === 0 && <p>No achievements have been shared.</p>}
    {download.error && <p role="alert">{download.error.message}</p>}
    {records.data?.map(record => <article className="advisor-attention" key={record.id}>
      <h3>{record.title}</h3>
      <p>{record.category} · <time dateTime={record.date}>{record.date}</time></p>
      {record.issuer && <p>{record.issuer}</p>}
      {record.contribution && <p>{record.contribution}</p>}
      {record.hasEvidence && <button type="button" disabled={download.isPending} onClick={() => download.mutate(record.id)}>Download evidence</button>}
    </article>)}
  </section>;
}

export default function Advisor() {
  return <MotionConfig reducedMotion="user"><AdvisorWorkspace /></MotionConfig>;
}

function AdvisorWorkspace() {
  const reduceMotion = useReducedMotion();
  const [page,showPage]=useState("Dashboard");
  function navigatePage(next:string,anchor?:string){
    showPage(next);
    setSelected("");
    requestAnimationFrame(()=>anchor?goToSection(anchor):window.scrollTo(0,0));
  }
  const [selected, setSelected] = useState("");
  const [profileArea,setProfileArea]=useState("results");
  const [rosterFilter, setRosterFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [course, setCourse] = useState<string>(courseList[0].code);
  const [period, setPeriod] = useState("");
  const [country,setCountry]=useState("");
  const [programme, setProgramme] = useState("");
  const [filterCourse, setFilterCourse] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [showAllAttention, setShowAllAttention] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const weeklyCounts=trpc.progress.weeklyRoster.useQuery(undefined,{refetchInterval:10000});
  const dashboard = trpc.advising.dashboard.useQuery(undefined, { retry: false, refetchInterval: 30000, refetchOnWindowFocus: true });
  const meeting = trpc.advising.addMeeting.useMutation();
  const followUp = trpc.advising.completeFollowUp.useMutation();
  const utils = trpc.useUtils();
  const saveName = trpc.advising.updateDisplayName.useMutation({
    onSuccess: (_result, { displayName }) => {
      utils.advising.dashboard.setData(undefined, existing =>
        existing && { ...existing, advisor: { ...existing.advisor, displayName: displayName.trim() } }
      );
      setEditingName(false);
    },
  });
  const panelMotion = {
    initial: reduceMotion ? false : { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.24 },
  };
  const data = dashboard.data;
  if (!data) return (
    <main className="admin-shell">
      {dashboard.error ? <p role="alert">{dashboard.error.message.includes("Too many r")?"The portal has reached its request limit. Wait a few minutes, then try again.":dashboard.error.message}</p> : <p role="status">Loading your advisor workspace...</p>}
      {dashboard.error?.data?.code === "FORBIDDEN" ? (
        <SignOutButton redirectUrl="/advisor"><button type="button">Sign in with another account</button></SignOutButton>
      ) : dashboard.error && <button onClick={() => void dashboard.refetch()}>Try again</button>}
    </main>
  );
  const student = data.students.find(s => s.id === selected);
  // The server orders submissions newest first, including repeat submissions.
  const latestByStudent = new Map<string, (typeof data.records)[number]>();
  for (const record of data.records) {
    if ((!period || record.semester === period) && record.verifiedStudentId && !latestByStudent.has(record.verifiedStudentId))
      latestByStudent.set(record.verifiedStudentId, record);
  }
  const latest = Array.from(latestByStudent.values()).filter(r => !programme || r.programme === programme);
  const programmes = [...new Set(data.records.flatMap(r => r.programme ? [r.programme] : []))].sort();
  const catalog = new Map<string, string>();
  for (const row of data.records) for (const c of row.courseAttendance) catalog.set(c.courseCode, c.courseName);
  for (const row of data.portalResults) for (const c of row.result.courses) catalog.set(c.code, c.name);
  for (const row of data.records) for (const c of row.previousGrades ?? []) {
    if (!catalog.has(c.courseCode)) catalog.set(c.courseCode, courseList.find(item => item.code === c.courseCode)?.name ?? c.courseCode);
  }
  if (!catalog.size) for (const item of courseList) catalog.set(item.code, item.name);
  const activeCourse = catalog.has(course) ? course : [...catalog.keys()][0];
  const gradeByStudent = new Map<string, string>();
  for (const row of data.portalResults) {
    if (period && !row.period.endsWith(" " + period)) continue;
    if (programme && latestByStudent.get(row.studentId)?.programme !== programme) continue;
    const grade = row.result.courses.find(c => c.code === activeCourse)?.grade;
    if (grade && !gradeByStudent.has(row.studentId)) gradeByStudent.set(row.studentId, grade.toUpperCase());
  }
  for (const row of data.records) {
    if (!row.verifiedStudentId || gradeByStudent.has(row.verifiedStudentId) || (programme && row.programme !== programme)) continue;
    const currentGrade = !period || row.semester === period
      ? row.courseAttendance.find(c => c.courseCode === activeCourse)?.grade
      : undefined;
    const previousGrade = row.previousGrades?.filter(c => c.courseCode === activeCourse && (!period || c.semester === period))
      .sort((a, b) => semesterList.indexOf(b.semester as typeof semesterList[number]) - semesterList.indexOf(a.semester as typeof semesterList[number]))[0]?.grade;
    const grade = currentGrade ?? previousGrade;
    if (grade) gradeByStudent.set(row.verifiedStudentId, grade);
  }
  const query = search.trim().toLowerCase();
  const origins=new Map<string,string>();
  for(const r of data.records){
    if(r.verifiedStudentId && "country" in r && typeof r.country==="string" && !origins.has(r.verifiedStudentId)) origins.set(r.verifiedStudentId,r.country);
  }
  const assigned=data.students.map(s=>({...s,country:profileCountry(s.id,data.advisor.id.startsWith("demo-cfgs-"),origins.get(s.id))}));
  const visibleStudents = assigned.filter(s => {
    const record = latestByStudent.get(s.id);
    return (s.name.toLowerCase().includes(query) || s.id.toLowerCase().includes(query))
      && (!country || country===s.country)
      && (!programme || record?.programme === programme)
      && (!period || !!record || data.portalResults.some(row => row.studentId === s.id && row.period.endsWith(" " + period))
        || data.records.some(row => row.verifiedStudentId === s.id && row.previousGrades?.some(g => g.semester === period)))
      && (!filterCourse || gradeByStudent.has(s.id) || record?.courseAttendance.some(c => c.courseCode === activeCourse))
      && (!gradeFilter || gradeByStudent.get(s.id) === gradeFilter);
  });
  const history = data.records.filter(r => r.verifiedStudentId === selected);
  const semesterResults = semesterList.flatMap(semester => history.find(r => r.semester === semester) ?? []);
  const studentResults = data.portalResults.filter(row => row.studentId === selected);
  const trend = studentResults.length
    ? [...studentResults].reverse().map(({ period, result }) => ({
        label: period.replace("Semester ", "S"),
        gpa: result.gpa ? Number(result.gpa) : null,
        cgpa: result.cgpa ? Number(result.cgpa) : null,
      }))
    : semesterResults.map(row => ({
        label: row.semester, gpa: row.gpa === null ? null : Number(row.gpa),
        cgpa: row.cgpa === null ? null : Number(row.cgpa),
      }));
  const timeline = [
    ...history.map(row => ({ key: "record:" + row.id, date: row.createdAt, label: "Attendance submitted · " + row.semester })),
    ...studentResults.map((row, index) => ({ key: "result:" + index, date: row.updatedAt, label: "Result saved · " + row.period })),
    ...data.meetings.filter(m => m.studentId === selected).flatMap(m => [
      { key: "meeting:" + m.id, date: m.date, label: "Advising meeting" },
      ...(m.completedAt ? [{ key: "completion:" + m.id, date: m.completedAt, label: "Follow-up completed · " + m.followUp }] : []),
    ]),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
  const visibleIds = new Set(visibleStudents.map(s => s.id));
  const attendanceRows = latest.filter(r => r.verifiedStudentId && visibleIds.has(r.verifiedStudentId));
  const heatmapCourses = [...new Set(attendanceRows.flatMap(r => r.courseAttendance.map(c => c.courseCode)))];
  const entries = attendanceRows.flatMap(r => r.courseAttendance.filter(c => c.courseCode === activeCourse));
  const gradeOrder = [...grades, ...[...new Set(gradeByStudent.values())].filter(g => !grades.some(value => value === g)).sort()];
  const gradeCounts = gradeOrder.map(grade => ({ grade, count: [...gradeByStudent.values()].filter(g => g === grade).length }));
  const attention = visibleStudents.flatMap(s => {
    const current = latestByStudent.get(s.id);
    const results = data.portalResults.filter(r => r.studentId === s.id);
    const missing = semesterList.slice(0, semesterList.findIndex(value => value === current?.semester) < 0 ? 0 : semesterList.findIndex(value => value === current?.semester))
      .filter(value => !results.some(r => r.period.endsWith(" " + value)) && !data.records.some(r =>
        r.verifiedStudentId === s.id && r.previousGrades?.some(g => g.semester === value)));
    const scores = results.filter(r => r.result.gpa).slice(0, 2);
    const overdue = data.meetings.filter(m => m.studentId === s.id && m.followUp && m.dueDate && m.dueDate < today && !m.completedAt);
    const reasons = [
      ...overdue.map(m => "Follow-up overdue since " + m.dueDate),
      ...(!current ? ["No attendance submission"] : current.courseAttendance.map(c=>({...c,attendancePercentage:weeklyCounts.data?.find(r=>r.id===s.id)?.attendance[c.courseCode]!==undefined?weeklyCounts.data.find(r=>r.id===s.id)!.attendance[c.courseCode]:c.attendancePercentage})).filter(c => c.attendancePercentage !== null && c.attendancePercentage < 80)
        .map(c => c.courseCode + " attendance " + c.attendancePercentage + "% (review guide: 80%)")),
      ...(missing.length ? ["No result on file for " + missing.join(", ")] : []),
      ...(scores.length === 2 && Number(scores[0].result.gpa) < Number(scores[1].result.gpa)
        ? ["GPA fell from " + scores[1].result.gpa + " to " + scores[0].result.gpa] : []),
    ];
    return reasons.length ? [{ ...s, reasons, overdue: overdue.length }] : [];
  }).sort((a, b) => b.overdue - a.overdue || b.reasons.length - a.reasons.length);
  const reviewByStudent = new Map(attention.map(row => [row.id,row]));
  const roster = visibleStudents.filter(row => rosterFilter === "all" || (rosterFilter === "review" ? reviewByStudent.has(row.id) : data.meetings.some(m => m.studentId === row.id && m.followUp && !m.completedAt)));
  const selectedReview = attention.find(item => item.id === selected);
  const activeFilters = [
    country && {label:country,clear:()=>setCountry("")},
    period && { label: period, clear: () => setPeriod("") },
    programme && { label: programme, clear: () => setProgramme("") },
    filterCourse && { label: activeCourse, clear: () => setFilterCourse(false) },
    gradeFilter && { label: activeCourse + " grade " + gradeFilter, clear: () => setGradeFilter("") },
    query && { label: "Search: " + search.trim(), clear: () => setSearch("") },
  ].filter(filter => typeof filter === "object");
  function clearFilters() {
    activeFilters.forEach(filter => filter.clear());
    setRosterFilter("all");
    setShowAllAttention(false);
  }
  return (
    <motion.main className="admin-shell advisor-page advisor-workspace" {...panelMotion}>
      <header className="advisor-hero">
        <img src="/aiu-official-logo-trim.png" alt="" width={52} height={52} />
        <div><p>Albukhary International University</p><h1>Academic advising</h1><p>{data.advisor.displayName ? "Welcome, " + data.advisor.displayName : data.advisor.name}</p></div>
        <motion.button type="button" whileTap={{ scale: 0.98 }} disabled={dashboard.isFetching} onClick={() => void dashboard.refetch()}>
          <RefreshCw size={17} aria-hidden="true" /> {dashboard.isFetching ? "Refreshing…" : "Refresh records"}
        </motion.button>
        <motion.button
          type="button"
          className="ai-assistant-trigger"
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowAI(true)}
          style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 16px',
            borderRadius: '8px',
            fontWeight: 500,
            cursor: 'pointer'
          }}
        >
          <Sparkles size={17} aria-hidden="true" /> AI Assistant
        </motion.button>
      </header>
      <AdvisorPreferences advisor={data.advisor} count={data.students.length} key={data.advisor.id} onDismiss={()=>{setEditingName(false);saveName.reset()}} editor={<>
      {(!data.advisor.displayName || editingName) && (
        <motion.section className="advisor-display-name" aria-labelledby="advisor-display-name-heading" {...panelMotion}>
          <h2 id="advisor-display-name-heading">{editingName ? "Edit display name" : "Choose your display name"}</h2>
          <p>Your dashboard greeting uses this name. Your assigned advisor identity stays linked to your account.</p>
          <form onSubmit={event => {
            event.preventDefault();
            const displayName = String(new FormData(event.currentTarget).get("displayName") ?? "").trim();
            if (displayName) saveName.mutate({ displayName });
          }}>
            <label htmlFor="advisor-display-name">Display name</label>
            <input id="advisor-display-name" name="displayName" defaultValue={data.advisor.displayName ?? data.advisor.name}
              minLength={1} maxLength={80} pattern=".*\S.*" required />
            <button type="submit" disabled={saveName.isPending}>{saveName.isPending ? "Saving…" : "Save display name"}</button>
            {editingName && <button type="button" disabled={saveName.isPending} onClick={() => setEditingName(false)}>Cancel</button>}
            {saveName.error && <p role="alert">{saveName.error.message}</p>}
          </form>
        </motion.section>
      )}
      {data.advisor.displayName && !editingName && <button onClick={()=>{saveName.reset();setEditingName(true)}}>Edit display name</button>}
      {saveName.isSuccess&&!editingName&&<p role="status">Display name saved · {data.advisor.displayName}</p>}
      </>}>
      <nav className="workspace-tabs advisor-pages" aria-label="Advisor pages">
        {["Dashboard","Assigned students","Analytics","Appointments and messages","Weekly simulation"].filter(label=>label!=="Weekly simulation"||data.demoReplay).map(label=><button key={label} aria-current={(student?"Assigned students":page)===label?"page":undefined} onClick={()=>navigatePage(label)}>{label}</button>)}
      </nav>
      {!student && page==="Dashboard" && <AdvisorDashboard key={data.advisor.id} students={data.students} meetings={data.meetings}
        demo={data.advisor.id.startsWith("demo-cfgs-")} onSelect={(id, intervention) => {
          setProfileArea(intervention ? "followups" : "results");
          setSelected(id);
          window.scrollTo(0,0);
        }}>
        <PlanAlerts onSelect={setSelected} /><SimulationAlerts onSelect={setSelected} /><AdvisorSupportQueue onSelect={setSelected} />
      </AdvisorDashboard>}
      {!student && page==="Analytics" && !data.advisor.id.startsWith("demo-cfgs-") && <Cohort mode="advisor"/>}
      {!student && data.demoReplay && <div hidden={page!=="Weekly simulation"}><AdvisorReplay/></div>}
      {(!student&&page==="Appointments and messages")&&<AdvisorCalendar students={data.students} key="calendar"/>}
      {student ? (
        <motion.div key={student.id} className="advisor-layout advisor-profile" {...panelMotion}>
          <div className="advisor-profile-head">
            <button onClick={() => navigatePage("Assigned students")}><ArrowLeft size={17} aria-hidden="true" /> Assigned students</button>
            <div className="advisor-student-identity"><h2>{student.name}</h2><p>{student.id} · {assigned.find(s=>s.id===student.id)?.country} · {latestByStudent.get(student.id)?.programme ?? "Programme pending"} · {latestByStudent.get(student.id)?.semester ?? "Semester pending"}</p></div>
          </div>
          <nav className="advisor-profile-tabs" aria-label="Student profile views">
            {[["results","Results"],["attendance","Attendance"],["predictions","Prediction history"],["followups","Follow-ups"],["support","Support requests"],["achievements","Shared achievements"]].map(([key,label])=><button key={key} aria-current={profileArea===key?"page":undefined} onClick={()=>setProfileArea(key)}>{label}</button>)}
          </nav>
          {(["predictions","support"] as const).includes(profileArea as "predictions"|"support") && <AdvisorProgress key={student.id+profileArea} studentId={student.id} view={profileArea as "predictions"|"support"}/>}
          {profileArea==="achievements" && <AdvisorAchievements key={student.id} studentId={student.id}/>}
          <div className="advisor-profile-panel" hidden={profileArea!=="attendance"}>
          {profileArea==="attendance" && <AdvisorProgress key={student.id} studentId={student.id} view="attendance"/>}
          {selectedReview && (
            <section aria-labelledby="advisor-profile-review">
              <h3 id="advisor-profile-review">Review flags</h3>
              <ul className="advisor-profile-flags">{selectedReview.reasons.map((reason, index) => (
                <li key={index}>{reason}</li>
              ))}</ul>
            </section>
          )}
          <h3 id="advisor-attendance">Original semester submissions</h3><p>Historical submitted percentages. Current class counts and recovery calculations are shown above.</p>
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
                <div className="advisor-table-scroll" role="region" aria-label="Reported course attendance" tabIndex={0}>
                <DataTable>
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
                        <td>{c.attendancePercentage === null ? "Not reported" : `${c.attendancePercentage}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
                </div>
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
          </div>
          <div className="advisor-profile-panel" hidden={profileArea!=="results"}>
          <section id="advisor-progress">
            <h3>GPA and CGPA by semester</h3>
            {trend.some(row => row.gpa !== null || row.cgpa !== null) ? <>
              <div className="advisor-trend" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend}><CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="label" minTickGap={12} /><YAxis domain={[0, 4]} width={28} />
                    <Tooltip /><Legend />
                    <Line name="GPA" dataKey="gpa" stroke="#08776d" strokeWidth={2} isAnimationActive={false} />
                    <Line name="CGPA" dataKey="cgpa" stroke="#4868a4" strokeWidth={2} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <ul>{trend.map((row, index) => <li key={index}>{row.label} · GPA {row.gpa?.toFixed(2) ?? "—"} · CGPA {row.cgpa?.toFixed(2) ?? "—"}</li>)}</ul>
            </> : <p>No GPA or CGPA has been reported.</p>}
          </section>
          <section id="advisor-results">
            <h3>Student portal result sheets</h3>
            {studentResults.map(({ period, result }, index) => (
              <details key={period + ":" + index}>
                <summary>{period} · GPA {result.gpa || "—"} · CGPA {result.cgpa || "—"}</summary>
                <p>Registered units {result.registeredUnits || "—"} · Counted credits {result.countedCredits || "—"} · Cumulative credits {result.cumulativeCredits || "—"}</p>
                <ul>
                  {result.courses.map(course => (
                    <li key={course.code}>{course.code} · {course.name} · {course.grade}{course.credits && " · " + course.credits + " credits"}</li>
                  ))}
                </ul>
              </details>
            ))}
            {!studentResults.length && <p>No result sheets shared yet.</p>}
          </section>
          </div>
          <div className="advisor-profile-panel" hidden={profileArea!=="followups"}>
            <AdvisorCalendar students={data.students} key={student.id} student={student.id}/>
          <section id="advisor-timeline">
            <h3>Advising timeline</h3>
            {timeline.length ? <ol className="advisor-timeline">{timeline.map(item => <li key={item.key}>
              <time>{typeof item.date === "string" ? item.date : new Date(item.date).toLocaleDateString()}</time>
              <span>{item.label}</span>
            </li>)}</ol> : <p>No advising activity recorded.</p>}
          </section>
          <section id="advisor-meetings">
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
                  {m.followUp && <>
                    <p>{m.shared ? "Shared with student" : "Advisor only"} · {m.completedAt ? "Completed" : "Open"}{m.dueDate && " · Due " + m.dueDate}</p>
                    <button disabled={followUp.isPending} onClick={() => followUp.mutate(
                      { meetingId: m.id, done: !m.completedAt },
                      { onSuccess: () => void dashboard.refetch() }
                    )}>{m.completedAt ? "Reopen follow-up" : "Mark complete"}</button>
                  </>}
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
                    studentId: selected,
                    date: String(fields.get("date")),
                    notes: String(fields.get("notes")),
                    followUp: String(fields.get("followUp")),
                    dueDate: String(fields.get("dueDate") || "") || undefined,
                    shared: fields.get("shared") === "on",
                  });
                  form.reset();
                  await dashboard.refetch();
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
                Private meeting notes
                <textarea name="notes" required maxLength={4000} />
              </label>
              <label>Follow-up due date <input name="dueDate" type="date" /></label>
              <label><input name="shared" type="checkbox" /> Share the follow-up with the student</label>
              <label>
                Follow-up
                <textarea name="followUp" maxLength={2000} />
              </label>
              <button disabled={meeting.isPending}>Save meeting</button>
              {meeting.error && <p role="alert">{meeting.error.message}</p>}
              {followUp.error && <p role="alert">{followUp.error.message}</p>}
            </form>
          </section>
          </div>
        </motion.div>
      ) : (
        <motion.div key={page} hidden={page==="Appointments and messages"||page==="Weekly simulation"} className="advisor-layout advisor-overview" {...panelMotion}>

          {dashboard.isRefetchError && <p role="alert">Couldn’t refresh records. The last loaded results are still shown.</p>}
          {!data.students.length ? <p>No students have been assigned to this advisor.</p> :
            !data.records.some(record => typeof record.id === "string") && (
              <p>No Clerk student submissions have been linked to this advisor’s roster. Older verified submissions appear when available.</p>
            )}
          <div hidden={page!=="Dashboard"} className="advisor-kpis">
            <motion.div {...panelMotion}><Users size={20} aria-hidden="true" /><strong>{data.students.length}</strong> Assigned students</motion.div>
            <motion.div {...panelMotion}><Activity size={20} aria-hidden="true" /><strong>{attendanceRows.length}</strong> Reporting attendance</motion.div>
            <motion.div {...panelMotion}><ClipboardCheck size={20} aria-hidden="true" /><strong>{attention.length}</strong> Students to review</motion.div>
          </div>
          <section hidden={page!=="Dashboard"} className="advisor-coverage" aria-labelledby="advisor-coverage-heading">
            <div className="advisor-section-heading"><div><h2 id="advisor-coverage-heading">Attendance reporting</h2><p>Students with a reported attendance record for the selected filters.</p></div></div>
            {data.students.length ? <><div className="advisor-coverage-label"><strong>{attendanceRows.length} reporting</strong><span>{data.students.length} assigned students</span></div>
              <div className="advisor-coverage-track" role="meter" aria-label="Assigned students reporting attendance for the selected filters" aria-valuemin={0} aria-valuemax={data.students.length} aria-valuenow={attendanceRows.length}><motion.span initial={reduceMotion ? false : { width: 0 }} animate={{ width: `${Math.min(attendanceRows.length / data.students.length * 100, 100)}%` }} /></div>
              <p>Filters affect the reporting count; the assigned student total includes your full roster.</p></> : <p>Attendance coverage will appear once students are assigned.</p>}
          </section>
          <section hidden={!["Assigned students","Analytics"].includes(page)} aria-labelledby="advisor-filter-heading">
            <div className="advisor-section-heading">
              <h2 id="advisor-filter-heading">Filters</h2>
              {!!activeFilters.length && <button type="button" onClick={clearFilters}>Clear all</button>}
            </div>
            <div className="advisor-filters">
              <label>Semester<select value={period} onChange={e => { setPeriod(e.target.value); setGradeFilter(""); }}>
                <option value="">All semesters</option>{semesterList.map(value => <option key={value}>{value}</option>)}
              </select></label>
              <label>Country of origin<select value={country} onChange={e=>setCountry(e.target.value)}><option value="">All countries</option>{[...new Set(assigned.map(s=>s.country))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
              <label>Programme<select value={programme} onChange={e => { setProgramme(e.target.value); setGradeFilter(""); }}>
                <option value="">All programmes</option>{programmes.map(value => <option key={value}>{value}</option>)}
              </select></label>
            </div>
            {!!activeFilters.length && <div className="advisor-filter-chips" aria-label="Active filters">
              {activeFilters.map(filter => <button key={filter.label} type="button" onClick={filter.clear}
                aria-label={"Remove filter: " + filter.label}>{filter.label}<X size={14} aria-hidden="true" /></button>)}
            </div>}
          </section>
          <section hidden={page!=="Dashboard"} id="advisor-review">
            <div className="advisor-section-heading"><h2>Needs attention</h2><span>{attention.length} to review</span></div>
            {!attention.length && <p>No review items for the current filters.</p>}
            <div id="advisor-review-list">
              {(showAllAttention ? attention : attention.slice(0, 4)).map(item => (
                <motion.button type="button" key={item.id} className="advisor-attention advisor-review-row"
                  whileTap={{ scale: 0.99 }} onClick={() => setSelected(item.id)}>
                  <span><strong>{item.name}</strong><small>{item.reasons[0]}</small></span>
                  {item.reasons.length > 1 && <span className="advisor-roster-pill">+{item.reasons.length - 1} more</span>}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </motion.button>
              ))}
            </div>
            {attention.length > 4 && <button type="button" aria-controls="advisor-review-list"
              aria-expanded={showAllAttention} onClick={() => setShowAllAttention(value => !value)}>
              {showAllAttention ? "Show fewer students" : "Show all " + attention.length + " students"}
            </button>}
          </section>
          <section hidden={page!=="Analytics"} id="advisor-grades">
            <h2>Course grade distribution</h2>
            <label>
              Course{" "}
              <select value={activeCourse} onChange={e => {setCourse(e.target.value); setGradeFilter("");}}>
                {[...catalog].sort(([a], [b]) => a.localeCompare(b)).map(([code, name]) => (
                  <option value={code} key={code}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {gradeByStudent.size} students with a reported grade · {entries.length} attendance records in the filtered roster
            </p>
            {!gradeByStudent.size && <p>No grades have been reported for this course and semester.</p>}
            <label><input type="checkbox" checked={filterCourse} onChange={e => setFilterCourse(e.target.checked)} /> Filter roster to this course</label>
            {!!gradeByStudent.size && <div className="advisor-grade-stack" aria-label="Grade distribution">
              {gradeCounts.filter(item => item.count).map(({ grade, count }) => (
                <motion.button key={grade} type="button" style={{ flexGrow: count }} layout={!reduceMotion} whileTap={{ scale: 0.98 }}
                  aria-label={grade + ": " + count + " students"}
                  aria-pressed={gradeFilter === grade}
                  onClick={() => setGradeFilter(gradeFilter === grade ? "" : grade)}>{grade}</motion.button>
              ))}
            </div>}
            {!!gradeByStudent.size && gradeCounts.filter(item => item.count > 0).map(({ grade: g, count }) => {
              return (
                <div className="grade-bar" key={g}>
                  <button type="button" disabled={!count} aria-pressed={gradeFilter === g}
                    onClick={() => setGradeFilter(gradeFilter === g ? "" : g)}>{g}</button>
                  <meter
                    aria-label={g + " grade count"}
                    value={count}
                    max={Math.max(1, gradeByStudent.size)}
                  />
                  <span>{count}</span>
                </div>
              );
            })}
          </section>
          <section hidden={page!=="Analytics"} id="advisor-heatmap">
            <h2>Attendance by student and course</h2>
            {attendanceRows.length ? <div className="advisor-table-scroll" tabIndex={0} role="region" aria-label="Course attendance matrix">
              <table><thead><tr><th scope="col">Student</th>{heatmapCourses.map(code => <th scope="col" key={code}>
                <button type="button" onClick={() => { setCourse(code); setGradeFilter(""); setFilterCourse(true); }}>{code}</button>
              </th>)}</tr></thead><tbody>
              {attendanceRows.map(row => <tr key={row.id}><th scope="row">
                <button type="button" onClick={() => setSelected(row.verifiedStudentId ?? "")}>{row.fullName}</button>
              </th>{heatmapCourses.map(code => {
                const value = row.courseAttendance.find(c => c.courseCode === code)?.attendancePercentage;
                return <td key={code} data-attendance={value == null ? "missing" : value < 80 ? "review" : "reported"}>
                  {value == null ? "—" : value + "%"}
                </td>;
              })}</tr>)}
              </tbody></table>
            </div> : <p>No attendance records for the current filters.</p>}
          </section>
          <section hidden={page!=="Assigned students"} id="advisor-roster">
            <header className="advisor-roster-heading"><h2>Assigned students</h2><strong>{data.students.length} in your roster</strong></header>
            <div className="advisor-filters">
              <label>Find a student<input type="search" placeholder="Name or student ID" value={search} onChange={e => setSearch(e.target.value)} /></label>
              <label>Grade in {activeCourse}<select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)}>
                <option value="">All grades</option>{gradeOrder.map(g => <option key={g}>{g}</option>)}
              </select></label>
            </div>
            <label>Roster view<select value={rosterFilter} onChange={e=>setRosterFilter(e.target.value)}><option value="all">All assigned</option><option value="review">Review flags</option><option value="followups">Open follow-ups</option></select></label>
            <p aria-live="polite">{roster.length} of {data.students.length} assigned students shown</p>
            {(!!activeFilters.length || rosterFilter!=="all") && <button type="button" onClick={clearFilters}>Clear filters</button>}
            {!roster.length && <p className="advisor-empty">{data.students.length ? "No students match these filters." : "Assigned students will appear here."}</p>}
            {roster.map(s => (
              <motion.button
                className="roster-row"
                key={s.id}
                onClick={() => {setProfileArea("results");setSelected(s.id);window.scrollTo(0,0)}}
                whileHover={{ x: 3 }}
                whileTap={{ scale: 0.99 }}
              >
                <span><strong>{s.name}</strong><small>{s.id} · {s.country}</small></span>
                <span className="roster-status">{latestByStudent.get(s.id)?.semester ?? "Awaiting submission"}<small>{latestByStudent.get(s.id)?.programme}</small></span>
                <span>{reviewByStudent.has(s.id)?"Review suggested":"No review flags"}<small>{data.meetings.filter(m=>m.studentId===s.id&&m.followUp&&!m.completedAt).length} open follow-ups</small></span>
                <ArrowUpRight size={17} aria-hidden="true" />
              </motion.button>
            ))}
          </section>
          <section hidden={page!=="Analytics"} id="advisor-analytics">
            {page==="Analytics"&&<AdvisorAnalytics focusCountry={value=>{setCountry(value);navigatePage("Assigned students","advisor-roster")}} key={data.advisor.id} students={visibleStudents} records={latestByStudent} results={data.portalResults} meetings={data.meetings} open={(id,view)=>{setProfileArea(view);setSelected(id);window.scrollTo(0,0)}}/>}
          </section>
        </motion.div>
      )}
      </AdvisorPreferences>
      {showAI && (
        <AIChatBox
          studentData={data.students}
          onClose={() => setShowAI(false)}
        />
      )}
    </motion.main>
  );
}
