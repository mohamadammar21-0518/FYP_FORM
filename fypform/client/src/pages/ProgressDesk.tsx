import { useId, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import { useDesktopPageMotion } from "@/hooks/useDesktopPageMotion";
import {
  ArrowUpRight,
  CalendarDays,
  Sparkles,
  ShieldCheck,
  TriangleAlert,
  CalendarCheck2,
  History,
  ChartNoAxesCombined,
  GraduationCap,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { trpc } from "@/lib/trpc";
import type { weeklyEstimates } from "@shared/weeklyModel";
import { weeklyReadiness } from "@shared/weeklyModel";
import { weeklyExplanation } from "@shared/weeklyExplanation";
import type { weeklyHistory } from "@shared/progress";
import type { CurrentSemester, PreviousResult } from "@shared/studentPortal";
import model from "@shared/weekly-model.json";
import { ForecastExplanation } from "./ForecastExplanation";
import "./progress-desk.css";
import "./progress-insights.css";

type Props = {
  client: ReturnType<typeof trpc.createClient>;
  runs: ReturnType<typeof weeklyEstimates>;
  history: ReturnType<typeof weeklyHistory>;
  current: CurrentSemester;
  results: Record<string, PreviousResult>;
  demo?: number;
  ai?: boolean;
  baseline: ReactNode;
  guidance?: ReactNode;
};
const pct = (n: number) => Number(n.toFixed(1)) + "%";
const factorValue = (f: { value: number; unit: string }) =>
  f.unit === "gpa" ? f.value.toFixed(2) + " / 4.00" : pct(f.value * 100);
const threshold = Math.round(model.threshold * 100);
const recordViews = [
  { id: "courses", label: "Course attendance", icon: CalendarCheck2 },
  { id: "history", label: "Weekly history", icon: History },
  { id: "baseline", label: "Real-data estimate", icon: ChartNoAxesCombined },
] as const;
export function ProgressDesk({
  client,
  runs,
  history,
  current,
  results,
  demo,
  ai,
  baseline,
  guidance,
}: Props) {
  const [recordsView, setRecordsView] =
    useState<(typeof recordViews)[number]["id"]>("courses");
  const [historyWeek, setHistoryWeek] = useState<number>();
  const recordsId = useId();
  const recordsMotion = useDesktopPageMotion(recordsView);
  const activeHistory =
    history.find(report => report.week === historyWeek) ?? history[0];
  const activeRun = runs.find(run => run.week === activeHistory?.week);
  const [week, selectWeek] = useState<number | null>(null),
    [measure, setMeasure] = useState("Risk estimate");
  const reduced = useReducedMotion(),
    gradient = useId().replace(/:/g, ""),
    outlook = useRef<HTMLElement>(null);
  const plans = useQuery({
    queryKey: [
      "insight-plans",
      current.studentId,
      current.semester,
      current.intakeYear,
      demo,
    ],
    queryFn: () =>
      demo
        ? client.progress.replayPlans.query({ number: demo })
        : client.progress.planMine.query(),
    refetchInterval: 10000,
  });
  const latest = runs.at(-1),
    selected = runs.find(r => r.week === week) ?? latest;
  const explanation = weeklyExplanation(runs, selected?.week),
    report = history.find(h => h.week === selected?.week);
  const readiness = weeklyReadiness(history, results, current.semester);
  const status = explanation
    ? {
        review: "Review active",
        watch: "Watch this week",
        cleared: "Review cleared",
        monitoring: "Keep going",
      }[explanation.state]
    : "More information needed";
  const historical = !!selected && selected.week !== latest?.week,
    stale = !!latest && history.some(h => h.week > latest.week);
  const rows = runs
    .filter(r => !selected || r.week <= selected.week)
    .map(r => ({
      name: "W" + r.week,
      "Risk estimate": Number((r.score * 100).toFixed(1)),
      "Weekly attendance": Number((r.rate * 100).toFixed(1)),
    }));
  const courses = current.courseAttendance
    .map(c => {
      const plan = plans.data?.find(p => p.data.courseCode === c.courseCode);
      const weekly = history.find(w =>
        w.courses.some(r => r.code === c.courseCode && r.attendance != null)
      );
      const record = weekly?.courses.find(r => r.code === c.courseCode);
      return {
        ...c,
        value: plan
          ? plan.calculation.current
          : (record?.attendance ?? c.attendancePercentage),
        source: plan
          ? "Overall attendance so far"
          : weekly
            ? "Week " + weekly.week + " attendance"
            : "Semester record",
        plan,
      };
    })
    .sort((a, b) => (a.value ?? 101) - (b.value ?? 101));
  const low = courses.filter(c => c.value != null && c.value < 80),
    urgent = courses.find(c => c.plan && !c.plan.calculation.possible);
  const planned =
    low.find(c => c.plan) ??
    courses.find(c => c.plan && c.plan.calculation.needed > 0);
  const steps = urgent
    ? [
        {
          title: "Contact your advisor",
          text:
            "The saved schedule for " +
            urgent.courseName +
            " cannot reach 80%, even with full attendance. Check the record and agree a plan.",
          href: "#student/advisor",
          action: "Arrange a check-in",
        },
        {
          title: "Check the course schedule",
          text: "Review cancellations, replacements and any missing reports before planning the remaining classes.",
          href: "#student/attendance/timetable",
          action: "Review course plan",
        },
      ]
    : [
        ...(latest?.active
          ? [
              {
                title: "Arrange an advisor check-in",
                text: "Your latest weekly review is active. Bring your attendance record and discuss one practical action.",
                href: "#student/advisor",
                action: "Contact advisor",
              },
            ]
          : [
              {
                title: "Keep your next week up to date",
                text: "Add actual held and attended counts. This keeps your totals and weekly estimate current.",
                href: "#student/attendance/weekly",
                action: "Record attendance",
              },
            ]),
        planned
          ? {
              title: "Plan your remaining attendance",
              text: `For ${planned.courseName}, attend at least ${planned.plan!.calculation.needed} of ${planned.plan!.calculation.remaining} remaining ${planned.plan!.data.unit} to finish at 80% or higher.`,
              href: "#student/attendance/timetable",
              action: "Open recovery plan",
            }
          : {
              title: plans.isError
                ? "Review your attendance plans"
                : courses.some(c => !c.plan)
                  ? "Set up your course schedules"
                  : "Keep your records complete",
              text: plans.isError
                ? "Your plans could not be loaded. Open Attendance to retry."
                : courses.some(c => !c.plan)
                  ? "Confirm teaching weeks and classes per week so the portal can calculate remaining classes."
                  : "Your saved attendance already covers the semester target. Keep attending any remaining classes and finish your weekly reports.",
              href: "#student/attendance/timetable",
              action: "Open course plans",
            },
      ];
  const facts = explanation
    ? [
        "Experimental synthetic Semester 2 model; target is a simulated semester mark below 50, not dropout, failure certainty or exam eligibility.",
        `Selected Week ${selected!.week}, estimated risk ${pct(selected!.score * 100)}, review state ${status}. ${report?.courses.length ?? 0} of ${courses.length} courses reported.`,
        ...explanation.factors.map(
          f =>
            f.name +
            ": " +
            factorValue(f) +
            (f.previous == null
              ? ""
              : ", previous " + factorValue({ ...f, value: f.previous }))
        ),
        explanation.message,
        explanation.largest
          ? "Largest model-input change since the previous week: " +
            explanation.largest.name +
            ". Determined by coefficient × input change in log-odds, not a causal claim."
          : "No changing factor can be identified for this week.",
        ...steps.map(
          s =>
            "Current next step (latest records, not a historical projection): " +
            s.text
        ),
      ]
    : [];
  function viewWeek(next: number) {
    selectWeek(next);
    outlook.current?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  }
  return (
    <div className="pi">
      <header className="pi-heading">
        <div>
          <span>
            {current.semester} ·{" "}
            {demo ? "Practice student · Real UCI model" : "Your saved records · Real UCI model"}
          </span>
          <h1>My progress</h1>
          <p>
            Your results, attendance and next steps.
          </p>
        </div>
        <a href="#student/attendance/weekly">
          <CalendarDays size={16} />
          Log attendance
        </a>
      </header>
      <div className="pi-overview">
        <section className="pi-card pi-real-estimate" aria-labelledby="pi-real-title"><header><div><span className="pi-label">REAL-DATA RESEARCH MODEL</span><h2 id="pi-real-title">Completion outlook</h2></div><GraduationCap size={24} aria-hidden="true"/></header>{baseline}</section>
        <aside className="pi-card task-shortcuts"><span className="pi-label">NEXT STEP</span><h2>Keep moving forward</h2><a href="#student/attendance/weekly"><CalendarDays size={20} aria-hidden="true"/><span>Log attendance</span><ArrowUpRight size={16}/></a><a href="#student/results/past"><GraduationCap size={20} aria-hidden="true"/><span>Review results</span><ArrowUpRight size={16}/></a><a href="#student/advisor"><ShieldCheck size={20} aria-hidden="true"/><span>Advisor feedback</span><ArrowUpRight size={16}/></a><small>Choose one task to work on next.</small></aside>
      </div>
      <section className="pi-records" aria-labelledby={recordsId + "-title"}>
        <header className="pi-records-heading">
          <div>
            <span className="pi-label">YOUR RECORDS</span>
            <h2 id={recordsId + "-title"}>A closer look at your progress</h2>
          </div>
          <p>Explore your courses, weekly check-ins and semester outlook.</p>
        </header>
        <div
          className="pi-record-tabs"
          role="tablist"
          aria-label="Progress records"
        >
          {recordViews.map((view, index) => {
            const Icon = view.icon;
            return (
              <button
                key={view.id}
                type="button"
                role="tab"
                id={recordsId + "-tab-" + view.id}
                aria-controls={recordsId + "-panel-" + view.id}
                aria-selected={recordsView === view.id}
                tabIndex={recordsView === view.id ? 0 : -1}
                onClick={() => setRecordsView(view.id)}
                onKeyDown={event => {
                  const positions: Record<string, number> = {
                    ArrowRight: (index + 1) % recordViews.length,
                    ArrowLeft:
                      (index + recordViews.length - 1) % recordViews.length,
                    Home: 0,
                    End: recordViews.length - 1,
                  };
                  const next = positions[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  setRecordsView(recordViews[next].id);
                  document
                    .getElementById(recordsId + "-tab-" + recordViews[next].id)
                    ?.focus();
                }}
              >
                <Icon size={19} aria-hidden="true" />
                <span>{view.label}</span>
                {view.id === "history" && <small>{history.length}</small>}
              </button>
            );
          })}
        </div>
        <div className="pi-record-content" ref={recordsMotion}>
          <section
            role="tabpanel"
            id={recordsId + "-panel-courses"}
            aria-labelledby={recordsId + "-tab-courses"}
            hidden={recordsView !== "courses"}
            tabIndex={0}
          >
            <div className="pi-record-intro">
              <h3>Attendance by course</h3>
              <span>
                {low.length
                  ? `${low.length} below the 80% guide`
                  : "80% attendance guide"}
              </span>
            </div>
            <div className="pi-attendance-cards">
              {courses.map(course => (
                <article
                  key={course.courseCode}
                  className="pi-attendance-card"
                  data-low={course.value != null && course.value < 80}
                >
                  <small>{course.courseCode}</small>
                  <h4>{course.courseName}</h4>
                  <div className="pi-attendance-value">
                    <strong>
                      {course.value == null ? "—" : pct(course.value)}
                    </strong>
                    <span>
                      {course.value == null
                        ? "Awaiting report"
                        : course.value < 80
                          ? "Below guide"
                          : "On track"}
                    </span>
                  </div>
                  {course.value != null && (
                    <progress
                      max={100}
                      value={Math.min(100, Math.max(0, course.value))}
                      aria-label={course.courseName + " attendance"}
                    />
                  )}
                  <p>{course.source}</p>
                </article>
              ))}
            </div>
            <a className="pi-record-link" href="#student/attendance/timetable">
              Explore your attendance plan{" "}
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </section>
          <section
            role="tabpanel"
            id={recordsId + "-panel-history"}
            aria-labelledby={recordsId + "-tab-history"}
            hidden={recordsView !== "history"}
            tabIndex={0}
          >
            {!activeHistory ? (
              <div className="pi-record-empty">
                <History size={28} aria-hidden="true" />
                <h3>Your story builds week by week</h3>
                <p>Your saved check-ins will appear here.</p>
                <a href="#student/attendance/weekly">
                  Record your first week <ArrowUpRight size={16} />
                </a>
              </div>
            ) : (
              <>
                <div className="pi-week-selector" aria-label="Reported weeks">
                  {history.map(report => (
                    <button
                      key={report.week}
                      type="button"
                      aria-pressed={activeHistory.week === report.week}
                      onClick={() => setHistoryWeek(report.week)}
                    >
                      <strong>Week {report.week}</strong>
                      <small>{report.date}</small>
                    </button>
                  ))}
                </div>
                <div className="pi-record-intro">
                  <h3>Week {activeHistory.week} check-in</h3>
                  <span>Recorded attendance · separate from the completion model</span>
                </div>
                <div className="pi-report-table">
                  <table>
                    <caption className="sr-only">
                      Week {activeHistory.week} course attendance
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Course</th>
                        <th scope="col">Attended / held</th>
                        <th scope="col">Attendance</th>
                        <th scope="col">Recent average</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeHistory.courses.map(course => (
                        <tr key={course.code}>
                          <th scope="row">{course.code}</th>
                          <td>
                            {course.held === undefined
                              ? "Counts not entered"
                              : `${course.attended} / ${course.held}`}
                          </td>
                          <td>
                            {course.attendance == null
                              ? "Not reported"
                              : pct(course.attendance)}
                          </td>
                          <td>
                            {course.forecast == null
                              ? "—"
                              : pct(course.forecast)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

              </>
            )}
          </section>
          <section
            role="tabpanel"
            id={recordsId + "-panel-baseline"}
            aria-labelledby={recordsId + "-tab-baseline"}
            hidden={recordsView !== "baseline"}
            tabIndex={0}
          >
            <div className="pi-record-intro">
              <h3>Semester 2 completion estimate</h3>
              <span>Based on previous results</span>
            </div>
            <p className="pi-baseline-context">
              This model uses previous academic completion. Attendance records below are separate planning information.
            </p>
            <p>The real-data prediction is shown at the top of this page. It uses Semester 1 course count and completion fraction.</p>
          </section>
        </div>
      </section>
      {guidance && (
        <details className="pi-card">
          <summary>Other review guides</summary>
          {guidance}
        </details>
      )}
    </div>
  );
}
