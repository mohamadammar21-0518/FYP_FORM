import {showUpdate} from "@shared/advisorPreferences";
import { useDesktopPageMotion } from "@/hooks/useDesktopPageMotion";
import {useAdvisorPreferences} from "./AdvisorPreferences";
import { useEffect, useState, type ReactNode } from "react";
import { Bell, ClipboardList, ListFilter, ArrowUpRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useConsultations } from "./Consultations";
import "./advisor-dashboard.css";

type Task = {
  id: number;
  studentId: string;
  followUp: string | null;
  dueDate: string | null;
  completedAt: Date | null;
  shared: boolean;
};
type Student = { id: string; name: string };
export function AdvisorDashboard({
  students,
  meetings,
  demo,
  onSelect,
  children,
}: {
  students: Student[];
  meetings: Task[];
  demo: boolean;
  onSelect: (id: string, intervention?: boolean) => void;
  children: ReactNode;
}) {
  const { client } = trpc.useUtils();
  const feed = useConsultations(client, { role: "advisor" });
  const weekly=trpc.progress.weeklyRoster.useQuery(undefined,{refetchInterval:10000});
  const risk = trpc.progress.advisorRisk.useMutation();
  const { mutate } = risk;
  useEffect(() => {
    if (demo) mutate({ confirmedComplete: true });
  }, [demo, mutate]);
  const [tab, setTab] = useState("Priority queue");
  const motionScope = useDesktopPageMotion<HTMLElement>(tab);
  const [filter, setFilter] = useState("All students");
  const [search, setSearch] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date());
  const prefs=useAdvisorPreferences();
  const events = feed.data?.messages ?? [];
  const unread = events.filter(event => !event.advisorRead);
  const tasks = meetings.filter(task => task.followUp?.trim());
  const open = tasks.filter(task => !task.completedAt);
  const overdue = open.filter(task => task.dueDate && task.dueDate < today);
  const results = demo || confirmed ? (risk.data ?? []) : [];
  const shown = unread.filter(event => showUpdate(event.kind, prefs));
  const rows = students
    .map(student => ({
      ...student,
      weekly:weekly.data?.find(row=>row.id===student.id),
      estimate: results.find(row => row.id === student.id),
      overdue: overdue.filter(task => task.studentId === student.id).length,
      alerts: unread.filter(
        event => event.student === student.id && event.kind === "weekly"
      ).length,
    }))
    .sort(
      (a, b) =>
        b.overdue - a.overdue ||
        b.alerts - a.alerts ||
        Number(!!b.estimate?.review) - Number(!!a.estimate?.review) ||
        (a.estimate?.model === b.estimate?.model
          ? (b.estimate?.score ?? -1) - (a.estimate?.score ?? -1)
          : String(a.estimate?.model ?? "").localeCompare(
              String(b.estimate?.model ?? "")
            )) ||
        a.name.localeCompare(b.name)
    );
  const visible = rows.filter(
    row =>
      (row.name + " " + row.id)
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (filter === "All students" ||
        (filter === "Needs review" &&
          (row.estimate?.review || row.alerts || row.overdue)) ||
        (filter === "Without estimate" && row.estimate?.score == null))
  );
  const tabs = [
    ["Priority queue", ListFilter],
    ["Alerts", Bell],
    ["Interventions", ClipboardList],
  ] as const;
  return (
    <section
      className="advisor-command"
      ref={motionScope}
      aria-labelledby="advisor-command-title"
    >
      <header>
        <div>
          <h2 id="advisor-command-title">My students</h2>
          <p>Follow up, review progress and give feedback.</p>
        </div>
        {demo && <small>CFGS demo cohort</small>}
      </header>
      <div className="advisor-metrics">
        <div>
          <button type="button" className="task-metric-link" onClick={()=>{setTab("Priority queue");setFilter("All students");}}>Assigned students</button>
          <strong>{students.length}</strong>
        </div>
        <div>
          <button type="button" className="task-metric-link" onClick={()=>{setTab("Priority queue");setFilter("Needs review");}}>Needs attention</button>
          <strong>
            {rows.filter(row=>row.overdue || row.alerts || row.estimate?.review).length}
          </strong>
        </div>
        <div>
          <button type="button" className="task-metric-link" onClick={()=>setTab("Alerts")}>New updates</button>
          <strong>{feed.data ? shown.length : "—"}</strong>
        </div>
        <div>
          <button type="button" className="task-metric-link" onClick={()=>setTab("Interventions")}>Open follow-ups</button>
          <strong>{open.length}</strong>
          <small>{overdue.length} overdue</small>
        </div>
      </div>
      <nav aria-label="Advising dashboard views">
        {tabs.map(([label, Icon]) => (
          <button
            key={label}
            aria-pressed={tab === label}
            onClick={() => setTab(label)}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </nav>
      {tab === "Priority queue" && (
        <>
          <p className="task-model-hint">Follow-ups and unread updates appear first.</p>
          <details className="task-model-details"><summary>Prediction details</summary><p>UCI model: chance of incomplete Semester 2 units, using Semester 1 course count and fraction passed. GPA and weekly attendance are excluded. Research threshold 93.6%; below threshold does not mean low probability. Not validated for AIU decisions.</p></details>
          <div className="advisor-controls">
            <label>
              Find student
              <input
                type="search"
                placeholder="Name or student ID"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
            </label>
            <label>
              Show
              <select
                value={filter}
                onChange={event => setFilter(event.target.value)}
              >
                {["All students", "Needs review", "Without estimate"].map(
                  label => (
                    <option key={label}>{label}</option>
                  )
                )}
              </select>
            </label>
            <button
              disabled={risk.isPending || (!demo && !confirmed)}
              onClick={() => mutate({ confirmedComplete: true })}
            >
              {risk.isPending
                ? "Calculating…"
                : results.length
                  ? "Refresh estimates"
                  : "Run estimates"}
            </button>
          </div>
          {!demo && (
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={event => {
                  setConfirmed(event.target.checked);
                  risk.reset();
                }}
              />{" "}
              I checked that eligible Semester 1 sheets include every enrolled
              course and final outcome.
            </label>
          )}
          {risk.error && <p role="alert">{risk.error.message}</p>}
          <div className="advisor-rows" aria-label="Prioritized students">
            {visible.map(row => (
              <article key={row.id}>
                <div>
                  <strong>{row.name}</strong>
                  <small>{row.id}</small>
                </div>
                <div>
                  <strong>{row.estimate?.score==null?'Estimate unavailable':(100*row.estimate.score).toFixed(1)+'%'}</strong>
                  <small>Incomplete units · {row.estimate?.model ?? 'UCI model'}</small>

                </div>
                <div>
                  {row.overdue > 0 && <b>{row.overdue} overdue · </b>}
                  {row.alerts > 0 && <b>{row.alerts} weekly updates · </b>}
                  {row.estimate?.reason ?? "Run the real-data estimate to see this result"}
                </div>
                <button
                  onClick={() => onSelect(row.id)}
                  aria-label={"Open " + row.name}
                >
                  Review <ArrowUpRight size={14} />
                </button>
                  {row.estimate?.score!=null && <details className="advisor-model-explanation"><summary>Prediction details</summary><p>{row.estimate.explanation}</p>{row.estimate.evidence.map((text,i)=><p key={i}>{text}</p>)}<small>Research threshold 93.6%. Below threshold does not mean low probability. Not validated for AIU.</small></details>}
              </article>
            ))}
          </div>
          {!visible.length && <p>No students match the current filters.</p>}
        </>
      )}
      {tab === "Alerts" && (
        <>
          {feed.isError && (
            <p role="alert">
              Could not load updates.{" "}
              <button onClick={() => void feed.refetch()}>Retry</button>
            </p>
          )}
          <div className="advisor-rows">
            {shown.map(event => (
              <article key={event.id}>
                <div>
                  <strong>
                    {prefs.hidden?"Student update":students.find(s => s.id === event.student)?.name ??
                      event.student}
                  </strong>
                  <small>
                    {new Date(event.created).toLocaleString("en-MY", {
                      timeZone: "Asia/Kuala_Lumpur",
                    })}{" "}
                    MYT
                  </small>
                </div>
                <p>
                  {prefs.hidden?"Preview hidden":event.body.replace(
                    /Contact your advisor\.$/,
                    "Contact the student to arrange a review."
                  )}
                </p>
                <button onClick={() => onSelect(event.student)}>
                  Open record
                </button>
              </article>
            ))}
          </div>
          {feed.data && !shown.length && <p>No unread updates match your preferences.</p>}
          {children}
        </>
      )}
      {tab === "Interventions" && (
        <div className="advisor-rows">
          {!tasks.length && (
            <p>Open a student record to add a meeting and a follow-up.</p>
          )}
          {[...tasks]
            .sort(
              (a, b) =>
                Number(!!a.completedAt) - Number(!!b.completedAt) ||
                (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")
            )
            .map(task => (
              <article key={task.id}>
                <div>
                  <strong>
                    {students.find(student => student.id === task.studentId)
                      ?.name ?? task.studentId}
                  </strong>
                  <small>{task.followUp}</small>
                </div>
                <div>
                  <strong>
                    {task.completedAt
                      ? "Completed"
                      : task.dueDate && task.dueDate < today
                        ? "Overdue"
                        : "Open"}
                  </strong>
                  <small>
                    {task.dueDate ? "Due " + task.dueDate : "No due date"} ·{" "}
                    {task.shared ? "Shared" : "Advisor only"}
                  </small>
                </div>
                <button onClick={() => onSelect(task.studentId, true)}>
                  Manage follow-up
                </button>
              </article>
            ))}
        </div>
      )}
    </section>
  );
}
