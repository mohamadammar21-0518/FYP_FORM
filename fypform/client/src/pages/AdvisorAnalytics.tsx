import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import model from "@shared/weekly-model.json";
import "./advisor-insights.css";

type Props = {
  focusCountry: (country: string) => void;
  students: { id: string; name: string; country: string }[];
  records: Map<
    string,
    {
      courseAttendance: {
        courseCode: string;
        attendancePercentage: number | null;
      }[];
      gpa: string | number | null;
      cgpa: string | number | null;
    }
  >;
  results: {
    studentId: string;
    period: string;
    result: { gpa?: string | null; cgpa?: string | null };
  }[];
  meetings: {
    id: number;
    studentId: string;
    followUp: string | null;
    dueDate: string | null;
    completedAt: Date | null;
  }[];
  open: (id: string, view: string) => void;
};
const views = [
  "Attendance",
  "Academic performance",
  "Risk trends",
  "Intervention outcomes",
  "Countries",
];
function average(values: number[]) {
  return values.length
    ? values.reduce((a, b) => a + b, 0) / values.length
    : null;
}
export function AdvisorAnalytics({
  focusCountry,
  students,
  records,
  results,
  meetings,
  open,
}: Props) {
  const [view, choose] = useState(views[0]);
  const [course, setCourse] = useState("");
  const [period, setPeriod] = useState("");
  const [selected, select] = useState("");
  const [status, filter] = useState("All");
  const [limit, setLimit] = useState(80);
  const [descending, setDescending] = useState(false);
  const [metric, setMetric] = useState("GPA");
  const active = students.find(s => s.id === selected) ?? students[0];
  const progress = trpc.progress.advisorView.useQuery(active?.id ?? "", {
    enabled: !!active && view === views[2],
    refetchInterval: 60000,
  });
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date());
  const courses = [
    ...new Set(
      students.flatMap(
        s => records.get(s.id)?.courseAttendance.map(c => c.courseCode) ?? []
      )
    ),
  ].sort();
  const periods = [
    ...new Set(
      results
        .filter(r => students.some(s => s.id === r.studentId))
        .map(r => r.period)
    ),
  ]
    .sort()
    .reverse();
  const byCourse = courses.includes(course) ? course : "";
  const byPeriod = periods.includes(period) ? period : "";
  const studentsData = students.map(s => {
    const record = records.get(s.id);
    const rates =
      record?.courseAttendance.flatMap(c =>
        (!byCourse || c.courseCode === byCourse) &&
        c.attendancePercentage != null
          ? [c.attendancePercentage]
          : []
      ) ?? [];
    const sheet = results.find(
      r => r.studentId === s.id && (!byPeriod || r.period === byPeriod)
    );
    const grade = metric === "GPA" ? "gpa" : "cgpa";
    const raw = sheet ? sheet.result[grade] : byPeriod ? null : record?.[grade];
    return {
      ...s,
      rate: average(rates),
      grade:
        raw != null && String(raw).trim() && Number.isFinite(Number(raw))
          ? Number(raw)
          : null,
      source:
        sheet?.period ??
        (record && !byPeriod ? "Semester submission" : "No result sheet"),
    };
  });
  const attendance = view === views[0];
  const rows = studentsData
    .map(s => ({ ...s, value: attendance ? s.rate : s.grade }))
    .sort((a, b) => {
      if (a.value == null || b.value == null)
        return Number(a.value == null) - Number(b.value == null);
      return descending ? b.value - a.value : a.value - b.value;
    });
  const values = rows.flatMap(s => (s.value === null ? [] : [s.value]));
  const mean = average(values);
  const tasks = meetings
    .filter(m => m.followUp?.trim() && students.some(s => s.id === m.studentId))
    .map(m => ({
      ...m,
      state: m.completedAt
        ? "Completed"
        : m.dueDate && m.dueDate < today
          ? "Overdue"
          : "Open",
    }));
  const done = tasks.filter(t => t.completedAt).length;
  const history = (progress.data?.runs ?? []).map(r => ({
    week: "W" + r.week,
    risk: +(100 * r.score).toFixed(1),
    attendance: +(100 * r.rate).toFixed(1),
    active: r.active,
  }));
  const latest = history.at(-1);
  return (
    <div className="ains">
      <header>
        <div>
          <h2>Student analytics</h2>
          <p>{students.length} students in the filtered roster</p>
        </div>
        <button
          onClick={() =>
            document.getElementById("advisor-roster")?.scrollIntoView()
          }
        >
          View roster <ArrowUp size={16} aria-hidden="true" />
        </button>
      </header>
      <nav aria-label="Analytics views">
        {views.map(v => (
          <button key={v} aria-pressed={view === v} onClick={() => choose(v)}>
            {v}
          </button>
        ))}
      </nav>
      {!active ? (
        <p>No students match your roster filters.</p>
      ) : view === "Countries" ? (
        <div>
          <h3>
            Country of origin ·{" "}
            {
              new Set(
                students.map(s => s.country).filter(c => c !== "Unreported")
              ).size
            }{" "}
            countries represented
          </h3>
          <p>
            Choose a row to see those students in your roster. Figures use the
            filtered roster and each student’s latest reported course average
            and CGPA. Country is excluded from risk scoring.
          </p>
          {Array.from(new Set(students.map(s => s.country)))
            .map(country => {
              const group = studentsData.filter(s => s.country === country);
              const rates = group.flatMap(s => {
                const value = average(
                  records
                    .get(s.id)
                    ?.courseAttendance.flatMap(c =>
                      c.attendancePercentage == null
                        ? []
                        : [c.attendancePercentage]
                    ) ?? []
                );
                return value == null ? [] : [value];
              });
              const grades = group.flatMap(s => {
                const value =
                  results.find(r => r.studentId === s.id)?.result.cgpa ??
                  records.get(s.id)?.cgpa;
                return value != null &&
                  String(value).trim() &&
                  Number.isFinite(Number(value))
                  ? [Number(value)]
                  : [];
              });
              const pending = tasks.filter(
                t => !t.completedAt && group.some(s => s.id === t.studentId)
              ).length;
              return { country, count: group.length, rates, grades, pending };
            })
            .sort(
              (a, b) => b.count - a.count || a.country.localeCompare(b.country)
            )
            .map(({ country, count, rates, grades, pending }) => (
              <button
                className="country-row"
                key={country}
                onClick={() => focusCountry(country)}
              >
                <span>
                  <strong>{country}</strong>
                  <small>
                    {count} of {students.length} students ·{" "}
                    {Math.round((count / students.length) * 100)}%
                  </small>
                  <span className="ains-bar">
                    <i
                      style={{
                        width: (count / students.length) * 100 + "%",
                        background: "#5446bb",
                      }}
                    />
                  </span>
                </span>
                <span>
                  Attendance{" "}
                  <strong>
                    {rates.length ? average(rates)?.toFixed(1) + "%" : "—"}
                  </strong>
                  <small>{rates.length} reporting</small>
                </span>
                <span>
                  CGPA{" "}
                  <strong>
                    {grades.length ? average(grades)?.toFixed(2) : "—"}
                  </strong>
                  <small>{grades.length} reporting</small>
                </span>
                <span>{pending} open follow-ups <ArrowUpRight size={16} aria-hidden="true" /></span>
              </button>
            ))}
        </div>
      ) : attendance || view === views[1] ? (
        <>
          <div className="ains-controls">
            {attendance ? (
              <>
                <label>
                  Course
                  <select
                    value={byCourse}
                    onChange={e => setCourse(e.target.value)}
                  >
                    <option value="">All courses</option>
                    {courses.map(c => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Review below {limit}%
                  <input
                    type="range"
                    min="50"
                    max="100"
                    value={limit}
                    onChange={e => setLimit(Number(e.target.value))}
                  />
                </label>
              </>
            ) : (
              <>
                <label>
                  Result period
                  <select
                    value={byPeriod}
                    onChange={e => setPeriod(e.target.value)}
                  >
                    <option value="">Latest per student</option>
                    {periods.map(p => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                {["GPA", "CGPA"].map(m => (
                  <button
                    key={m}
                    aria-pressed={metric === m}
                    onClick={() => setMetric(m)}
                  >
                    {m}
                  </button>
                ))}
              </>
            )}
            <button onClick={() => setDescending(value => !value)}>
              {descending ? <>Highest first <ArrowDown size={16} aria-hidden="true" /></> : <>Lowest first <ArrowUp size={16} aria-hidden="true" /></>}
            </button>
          </div>
          <div className="ains-summary">
            <div>
              Average {attendance ? "attendance" : metric}
              <strong>
                {mean === null
                  ? "—"
                  : mean.toFixed(attendance ? 1 : 2) + (attendance ? "%" : "")}
              </strong>
            </div>
            <div>
              Students reporting
              <strong>
                {values.length} / {students.length}
              </strong>
            </div>
            <div>
              {attendance ? "Below " + limit + "%" : "Below 2.00"}
              <strong>
                {values.filter(v => v < (attendance ? limit : 2)).length}
              </strong>
            </div>
          </div>
          <p>
            {attendance
              ? "Each student’s reported courses count equally. The slider changes this chart only."
              : "Latest uses the most recent sheet per student, with semester submissions as a fallback."}
          </p>
          <div className="ains-list">
            {rows.map(s => (
              <button
                key={s.id}
                onClick={() =>
                  open(s.id, attendance ? "attendance" : "results")
                }
              >
                <span>
                  {s.name}
                  <small>
                    {s.id} ·{" "}
                    {attendance ? byCourse || "Course average" : s.source}
                  </small>
                </span>
                <span className="ains-bar">
                  {s.value != null && (
                    <i
                      style={{
                        width:
                          Math.min(100, s.value * (attendance ? 1 : 25)) + "%",
                        background:
                          s.value < (attendance ? limit : 2)
                            ? "#bc501e"
                            : "#087969",
                      }}
                    />
                  )}
                </span>
                <strong>
                  {s.value == null
                    ? "No data"
                    : s.value.toFixed(attendance ? 1 : 2) +
                      (attendance ? "%" : "")}
                </strong>
              </button>
            ))}
          </div>
        </>
      ) : view === views[2] ? (
        <>
          <label>
            Student
            <select value={active.id} onChange={e => select(e.target.value)}>
              {students.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} · {s.id}
                </option>
              ))}
            </select>
          </label>
          {progress.isError ? (
            <button onClick={() => void progress.refetch()}>
              Retry weekly estimates
            </button>
          ) : progress.isLoading ? (
            <p>Loading weekly estimates…</p>
          ) : latest ? (
            <>
              <h3>
                {latest.week} · {latest.risk}% estimated risk ·{" "}
                {latest.active ? "Review active" : "No active review signal"}
              </h3>
              <p>
                Experimental model · Two consecutive weeks at or above{" "}
                {Math.round(model.threshold * 100)}% trigger review. Two below
                clear the signal.
              </p>
              <ResponsiveContainer width="100%" height={245}>
                <LineChart data={history} margin={{ right: 18, top: 15 }}>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" />
                  <XAxis dataKey="week" />
                  <YAxis width={42} unit="%" domain={[0, 100]} />
                  <Tooltip />
                  <ReferenceLine
                    y={model.threshold * 100}
                    stroke="#b84b22"
                    strokeDasharray="5 4"
                  />
                  <Line
                    dataKey="risk"
                    name="Risk (%)"
                    stroke="#5342c1"
                    strokeWidth={3}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="attendance"
                    name="Attendance (%)"
                    stroke="#087969"
                    strokeWidth={3}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
              <details>
                <summary>
                  Weekly values · Risk in purple, attendance in teal
                </summary>
                {history.map(r => (
                  <p key={r.week}>
                    {r.week} · Risk {r.risk}% · Attendance {r.attendance}% ·{" "}
                    {r.active ? "Review active" : "No active signal"}
                  </p>
                ))}
              </details>
            </>
          ) : (
            <p>
              Weekly estimates require Semester 1 GPA and consecutive Semester 2
              reports from week 1.
            </p>
          )}
          <button onClick={() => open(active.id, "predictions")}>
            Review prediction history
          </button>
        </>
      ) : (
        <>
          <div className="ains-summary">
            <div>
              Follow-ups<strong>{tasks.length}</strong>
            </div>
            <div>
              Completed<strong>{done}</strong>
            </div>
            <div>
              Completion rate
              <strong>
                {tasks.length
                  ? Math.round((done / tasks.length) * 100) + "%"
                  : "—"}
              </strong>
            </div>
          </div>
          <nav aria-label="Follow-up status">
            {["All", "Open", "Overdue", "Completed"].map(v => (
              <button
                key={v}
                aria-pressed={status === v}
                onClick={() => filter(v)}
              >
                {v} ({tasks.filter(t => v === "All" || t.state === v).length})
              </button>
            ))}
          </nav>
          <p>
            Completion tracks recorded actions. Check weekly progress separately
            to assess recovery.
          </p>
          {tasks
            .filter(t => status === "All" || status === t.state)
            .map(t => (
              <article key={t.id}>
                <strong>
                  {students.find(s => s.id === t.studentId)?.name} · {t.state}
                </strong>
                <p>{t.followUp}</p>
                <small>
                  {t.completedAt
                    ? "Completed " +
                      new Date(t.completedAt).toLocaleDateString("en-MY", {
                        timeZone: "Asia/Kuala_Lumpur",
                      })
                    : "Due " + (t.dueDate ?? "date pending")}
                </small>
                <button onClick={() => open(t.studentId, "followups")}>
                  Manage follow-up
                </button>
              </article>
            ))}
          {!tasks.some(t => status === "All" || status === t.state) && (
            <p>No follow-ups in this view.</p>
          )}
        </>
      )}
    </div>
  );
}
