import {WeeklyClassReport} from "./WeeklyClassReport";
import { useDesktopPageMotion } from "@/hooks/useDesktopPageMotion";
import { useState,useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ArrowUpRight, ChartSpline } from "lucide-react";
import type { CurrentSemester } from "@shared/studentPortal";
import type { weeklyHistory } from "@shared/progress";
import { trpc } from "@/lib/trpc";
import { AttendancePlanner } from "./AttendancePlanner";
import { StudentReplay } from "./CfgsReplay";
import "./attendance-desk.css";

type Client = ReturnType<typeof trpc.createClient>;
type Props = {
  current: CurrentSemester;
  history: ReturnType<typeof weeklyHistory>;
  client: Client;
  owner: string;
  tab: string;
  change: (t: string) => void;
  demo?: boolean;
};
export const initialAttendanceTab=()=>location.hash.endsWith("/timetable")?"Timetable":location.hash.endsWith("/weekly")?"Weekly reports":"Overview";
const pct = (v: number | null) =>
  v == null ? "—" : Number(v.toFixed(1)) + "%";
export function DemoAttendance(props: Omit<Props, "tab" | "change" | "demo">) {
  const [tab, change] = useState(initialAttendanceTab);
  useEffect(()=>{const sync=()=>change(initialAttendanceTab());window.addEventListener("hashchange",sync);return()=>window.removeEventListener("hashchange",sync)},[]);
  return (
    <>
      <AttendanceDesk {...props} tab={tab} change={change} demo />
      {tab === "Simulation" && (
        <StudentReplay client={props.client} simulationOnly />
      )}
    </>
  );
}
export function AttendanceDesk({
  current,
  history,
  client,
  owner,
  tab,
  change,
  demo,
}: Props) {
  const navigate=(next:string)=>{change(next);window.history.replaceState(null,'','#student/attendance'+(next==='Timetable'?'/timetable':next==='Weekly reports'?'/weekly':''));};
  const plans = useQuery({
    queryKey: ["attendance-plan", owner],
    queryFn: () => demo?client.progress.replayPlans.query({number:Number(current.studentId.slice(-3))}):client.progress.planMine.query(),
    
    refetchInterval: 15000,
  });
  const motionScope = useDesktopPageMotion(tab);
  const [onlyLow, filter] = useState(false);
  const [selected, select] = useState("");
  const rows = current.courseAttendance
    .map(c => {
      const plan = plans.data?.find(p => p.data.courseCode === c.courseCode);
      const week = history.find(w =>
        w.courses.some(v => v.code === c.courseCode && v.attendance != null)
      );
      const entry = week?.courses.find(v => v.code === c.courseCode);
      return {
        ...c,
        plan,
        week: week?.week,
        entry,
        rate: plan ? plan.calculation.current : c.attendancePercentage,
      };
    })
    .sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101));
  const known = rows.flatMap(r => (r.rate == null ? [] : [r.rate]));
  const low = rows.filter(r => r.rate != null && r.rate < 80);
  const totals =
    rows.every(r => r.plan?.data.unit === "classes") && rows.length > 0;
  const held = rows.reduce((s, r) => s + (r.plan?.data.held ?? 0), 0),
    attended = rows.reduce((s, r) => s + (r.plan?.data.attended ?? 0), 0);
  const avg =
    totals && held
      ? (attended / held) * 100
      : known.length
        ? known.reduce((a, b) => a + b, 0) / known.length
        : null;
  const weeks = [...history].reverse();
  return (
    <div className="atd" ref={motionScope}>
      <header>
        <div>
          <small>
            {current.semester} · {current.programme}
          </small>
          <h1>Class attendance</h1>
        </div>
        <button onClick={() => navigate("Timetable")}>
          <CalendarDays size={16} /> Timetable & totals
        </button>
      </header>
      <nav aria-label="Attendance views">
        {["Overview", "Weekly reports", "Timetable", "Simulation"].map(t => (
          <button
            key={t}
            aria-current={tab === t ? "page" : undefined}
            onClick={() => navigate(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === "Overview" && (
        <>
          <div className="atd-top">
            <section className="atd-score">
              <div
                className="atd-ring"
                style={{
                  background:
                    "conic-gradient(#97efda " + (avg ?? 0) + "%,#ffffff26 0)",
                }}
              >
                <strong>{pct(avg)}</strong>
              </div>
              <div>
                <h2>{totals ? "Class attendance" : "Course average"}</h2>
                <p>
                  {totals
                    ? attended + " of " + held + " classes attended"
                    : known.length + " of " + rows.length + " courses reported"}
                </p>
                <small>80% planning target</small>
              </div>
            </section>
            <section>
              <small>YOUR NEXT STEP</small>
              <h2>
                {low.length
                  ? "Focus on " + low[0].courseName
                  : known.length < rows.length
                    ? "Complete your records"
                    : "Keep up your attendance"}
              </h2>
              <p>
                {low.length
                  ? low.length +
                    " below target. Check how many classes you still need to attend."
                  : "Use scheduled, held and attended totals to plan the rest of your semester."}
              </p>
              <button onClick={() => navigate("Timetable")}>
                Calculate recovery <ArrowUpRight size={16} />
              </button>
            </section>
          </div>
          <section>
            <header>
              <h2>Attendance by course</h2>
              <label>
                <input
                  type="checkbox"
                  checked={onlyLow}
                  onChange={e => filter(e.target.checked)}
                />{" "}
                Below 80% ({low.length})
              </label>
            </header>
            {!demo && plans.isError && (
              <p role="alert">
                Class counts unavailable. Showing semester records.
              </p>
            )}
            {onlyLow && !low.length && <p>No reported courses below target.</p>}
            {(onlyLow ? low : rows).map(r => (
              <article key={r.courseCode}>
                <header>
                  <div>
                    <small>{r.courseCode}</small>
                    <h3>{r.courseName}</h3>
                  </div>
                  <strong>{pct(r.rate)}</strong>
                </header>
                <div className="atd-meter">
                  <i
                    data-low={r.rate != null && r.rate < 80}
                    style={{ width: (r.rate ?? 0) + "%" }}
                  />
                </div>
                <header>
                  <small>
                    {r.plan
                      ? r.plan.data.attended +
                        " / " +
                        r.plan.data.held +
                        " " +
                        r.plan.data.unit
                      : r.rate == null
                        ? "Not reported"
                        : r.rate < 80
                          ? "Below target"
                          : "At target or above"}
                  </small>
                  <button
                    onClick={() => {
                      select(r.courseCode);
                      navigate("Weekly reports");
                    }}
                  >
                    Weekly details <ArrowUpRight size={14} />
                  </button>
                </header>
                {r.plan && (
                  <p>
                    {r.plan.calculation.possible
                      ? "Attend " +
                        r.plan.calculation.needed +
                        " of " +
                        r.plan.calculation.remaining +
                        " remaining " +
                        r.plan.data.unit +
                        " to meet the target."
                      : "The remaining schedule cannot cover the gap. Contact your advisor."}
                  </p>
                )}
              </article>
            ))}
            <small>
              Recorded percentages are planning guides. Confirm exam eligibility
              with your school.
            </small>
          </section>
          <header>
            <a href="#student/support">
              <ChartSpline size={17} /> Progress & insights
            </a>
            <a href="#student/advisor">Contact advisor <ArrowUpRight size={16} aria-hidden="true" /></a>
          </header>
        </>
      )}
      {tab === "Weekly reports" && (
        <section><WeeklyClassReport client={client} current={current} history={history} demo={demo?Number(current.studentId.slice(-3)):undefined}/><section className="weekly-report-history"><div className="history-kicker">YOUR ATTENDANCE JOURNEY <span>{history.length} saved weeks</span></div>
          <header>
            <h2>Saved weekly attendance</h2>
            <select
              aria-label="Filter weekly course"
              value={selected}
              onChange={e => select(e.target.value)}
            >
              <option value="">All courses</option>
              {rows.map(r => (
                <option key={r.courseCode} value={r.courseCode}>
                  {r.courseCode}
                </option>
              ))}
            </select>
          </header>
          <p>
            Each tile shows one reported week. A dash means no entry for that
            course.
          </p>
          {!weeks.length && <p>No weekly records yet.</p>}
          {rows
            .filter(r => !selected || selected === r.courseCode)
            .map(r => (
              <article key={r.courseCode}>
                <h3>{r.courseName}</h3>
                <div className="atd-weeks">
                  {weeks.map(w => {
                    const saved = w.courses.find(c => c.code === r.courseCode);
                    const value = saved?.attendance ?? null;
                    return (
                      <div
                        key={w.week}
                        title={w.date}
                        data-state={
                          value == null ? "empty" : value < 80 ? "low" : "good"
                        }
                      >
                        W{w.week}
                        <strong>{pct(value)}</strong><small>{saved?.held!==undefined?`${saved.attended} / ${saved.held} attended`:value==null?"No report":"Percentage only"}</small>
                      </div>
                    );
                  })}
                </div>
                {r.entry?.forecast != null && (
                  <p>
                    Week {r.week} · Rolling forecast {pct(r.entry.forecast)}
                  </p>
                )}
              </article>
            ))}
        </section></section>
      )}
      <div hidden={tab !== "Timetable"}>
        {tab === "Timetable" && (
          <AttendancePlanner
            client={client}
            accountId={owner}
            courses={current.courseAttendance}
            demo={demo?Number(current.studentId.slice(-3)):undefined}
          />
        )}
      </div>
    </div>
  );
}
