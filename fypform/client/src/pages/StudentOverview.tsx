import { useId, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Globe2,
  GraduationCap,
  Pencil,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UserRound,
  CheckCircle2,
  CircleDashed,
} from "lucide-react";
import type { CurrentSemester, PreviousResult } from "@shared/studentPortal";
import type { weeklyEstimates } from "@shared/weeklyModel";
import {weeklyReadiness} from "@shared/weeklyModel";
import type { weeklyHistory } from "@shared/progress";
import type { AttendancePlan } from "@shared/attendancePlan";
import { calculatePlan, scheduledClasses } from "@shared/attendancePlan";
import { studyYearForSemester } from "@shared/courses";
import { profileCountry } from "@shared/studentCountry";
import model from "@shared/weekly-model.json";
import { ForecastExplanation } from "./ForecastExplanation";
import "./student-overview.css";
import "./student-overview-refresh.css";

const MotionCalendarDays = motion.create(CalendarDays);
const MotionGraduationCap = motion.create(GraduationCap);
const MotionShieldCheck = motion.create(ShieldCheck);
const MotionSparkles = motion.create(Sparkles);
const MotionTriangleAlert = motion.create(TriangleAlert);
const MotionUserRound = motion.create(UserRound);

function MotionTargetIcon() {
  const reduced = useReducedMotion();
  return (
    <motion.svg
      viewBox="0 0 48 48"
      width="48"
      height="48"
      aria-hidden="true"
      initial={false}
      animate={reduced ? undefined : { rotate: [0, -3, 3, 0] }}
      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
    >
      <motion.circle cx="24" cy="24" r="18" fill="#ffffff" stroke="#287768" strokeWidth="2" />
      <motion.circle cx="24" cy="24" r="11" fill="#edf6f1" stroke="#287768" strokeWidth="2" />
      <motion.circle cx="24" cy="24" r="4" fill="#287768" />
      <motion.path
        d="M24 24L36 12"
        fill="none"
        stroke="#287768"
        strokeWidth="2.5"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.7, delay: 0.2 }}
      />
    </motion.svg>
  );
}

type Props = {
  predictionPanel: ReactNode;
  current: CurrentSemester;
  runs: ReturnType<typeof weeklyEstimates>;
  history: ReturnType<typeof weeklyHistory>;
  records: [string, PreviousResult][];
  plans: (AttendancePlan & {countsThroughWeek?:number|null;awaitingWeek?:number|null})[];
  demo?: number;
  aiAvailable?: boolean;
  loading: boolean;
  error: boolean;
  retry: () => void;
  edit: () => void;
  follow?: string | null;
  missing: string[];
  profileImageUrl?: string;
};
const percentage = (n: number) => Number(n.toFixed(1)) + "%";
const number = (v: string | number | null | undefined) =>
  v == null || String(v).trim() === "" || !Number.isFinite(+v) ? null : +v;

function AttendanceWhatIf({
  current,
  plans,
}: Pick<Props, "current" | "plans">) {
  const [code, choose] = useState(
    current.courseAttendance[0]?.courseCode ?? ""
  );
  const [weeks, setWeeks] = useState("14");
  const [entries, setEntries] = useState<
    Record<string, { held: string; attended: string; classesPerWeek: string }>
  >({});
  const inputs = entries[code] ?? {
    held: "",
    attended: "",
    classesPerWeek: "",
  };
  const update = (patch: Partial<typeof inputs>) =>
    setEntries(old => ({ ...old, [code]: { ...inputs, ...patch } }));
  const [future, change] = useState<number | null>(null);
  const saved = plans.find(p => p.courseCode === code && p.unit === "classes");
  const scheduled = scheduledClasses(
    Number(weeks),
    Number(inputs.classesPerWeek)
  );
  const source = saved ?? { ...inputs, total: scheduled ?? "" };
  const values = {
    total: Number(source.total),
    held: Number(source.held),
    attended: Number(source.attended),
  };
  const valid =
    [source.total, source.held, source.attended].every(
      v => String(v).trim() !== ""
    ) &&
    Number.isInteger(values.total) &&
    values.total > 0 &&
    values.total <= 100000 &&
    Number.isInteger(values.held) &&
    values.held >= 0 &&
    Number.isInteger(values.attended) &&
    values.attended >= 0 &&
    values.attended <= values.held &&
    values.held <= values.total;
  const plan = valid ? calculatePlan(values) : null;
  const attend = plan
    ? Math.min(future ?? Math.min(plan.needed, plan.remaining), plan.remaining)
    : 0;
  const projected = plan
    ? (100 * (values.attended + attend)) / values.total
    : null;
  return (
    <section className="so-card so-planner" aria-labelledby="so-planner-title">
      <header>
        <div>
          <h2 id="so-planner-title">Attendance planner</h2>
          <p>Explore your remaining classes and the 80% target.</p>
        </div>
        <a href="#student/attendance">
          Manage attendance <ArrowUpRight size={16} />
        </a>
      </header>
      {current.courseAttendance.length ? (
        <>
          {saved && <p role="status">{saved.countsThroughWeek==null?'Set a baseline week in Manage attendance to link weekly counts.':`Class counts updated through week ${saved.countsThroughWeek}.`}{saved.awaitingWeek!=null?` Week ${saved.awaitingWeek} is missing; remaining classes are calculated only through the last complete week.`:''}</p>}
          <div className="so-schedule">
            <label>
              Teaching weeks in semester
              <input
                aria-label="Teaching weeks in semester"
                type="number"
                min="1"
                max="52"
                step="1"
                value={saved ? (saved.teachingWeeks ?? "") : weeks}
                readOnly={!!saved}
                placeholder={saved ? "Not recorded" : "14"}
                onChange={e => {
                  setWeeks(e.target.value);
                  change(null);
                }}
              />
            </label>
            <label>
              Classes per week for this course
              <input
                aria-label="Classes per week for this course"
                type="number"
                min="1"
                max="50"
                step="1"
                value={
                  saved ? (saved.classesPerWeek ?? "") : inputs.classesPerWeek
                }
                readOnly={!!saved}
                placeholder={saved ? "Not recorded" : "e.g. 2"}
                onChange={e => {
                  update({ classesPerWeek: e.target.value });
                  change(null);
                }}
              />
            </label>
            <p>
              {saved
                ? "Saved course plan. Change its schedule in Manage attendance."
                : scheduled
                  ? `${weeks} weeks × ${inputs.classesPerWeek} classes = ${scheduled} scheduled classes.`
                  : "Normally 14 teaching weeks. Enter how many classes this course has each week."}
            </p>
          </div>
          <div className="so-planner-grid">
            <label className="so-course">
              Course
              <select
                value={code}
                onChange={e => {
                  choose(e.target.value);
                  change(null);
                }}
              >
                {current.courseAttendance.map(c => (
                  <option key={c.courseCode} value={c.courseCode}>
                    {c.courseName}
                  </option>
                ))}
              </select>
            </label>
            <div className="so-counts">
              {(
                [
                  ["held", "Held"],
                  ["attended", "Attended"],
                  ["total", "Scheduled"],
                ] as const
              ).map(([key, label]) => (
                <label key={key}>
                  {label}
                  {saved ? (
                    <strong>{saved[key]}</strong>
                  ) : (
                    <input
                      aria-label={label + " classes"}
                      type="number"
                      min="0"
                      max="100000"
                      step="1"
                      readOnly={key === "total"}
                      value={key === "total" ? (scheduled ?? "") : inputs[key]}
                      placeholder="—"
                      onChange={e => {
                        update({ ...inputs, [key]: e.target.value });
                        change(null);
                      }}
                    />
                  )}
                </label>
              ))}
            </div>
            <div className="so-slider">
              <label htmlFor="so-future">
                {plan
                  ? `Attend ${attend} of ${plan.remaining} remaining classes`
                  : "Enter your weekly schedule and class counts"}
              </label>
              <input
                id="so-future"
                type="range"
                min="0"
                max={plan?.remaining || 0}
                disabled={!plan || !plan.remaining}
                value={attend}
                onChange={e => change(+e.target.value)}
              />
              <small>
                {saved ? "Based on saved counts" : "Unsaved planning inputs"} ·
                Simulation only
              </small>
            </div>
            <output
              className="so-projected"
              data-met={projected != null && projected >= 80}
            >
              <strong>{projected == null ? "—" : percentage(projected)}</strong>
              <span>Projected final attendance</span>
              {projected != null && (
                <b>{projected >= 80 ? "Target reached" : "Below target"}</b>
              )}
            </output>
          </div>
          {plan && (
            <p className="so-plan-note">
              {plan.possible
                ? `Attend at least ${plan.needed} of ${plan.remaining} remaining classes to reach 80%.`
                : `Even attending every remaining class reaches ${percentage(plan.best)}. Contact your advisor to discuss support.`}{" "}
              This calculation does not change your ML estimate.
            </p>
          )}
          {!valid && Object.values(inputs).some(Boolean) && (
            <p role="status" className="so-plan-note">
              Use whole numbers: attended ≤ held ≤ scheduled, with at least one
              scheduled class.
            </p>
          )}
        </>
      ) : (
        <p>
          Add your current courses to start planning.{" "}
          <button onClick={() => (location.hash = "#student/results")}>
            Open academics
          </button>
        </p>
      )}
    </section>
  );
}

export function StudentOverview({
  predictionPanel,
  current: c,
  runs,
  history,
  records,
  plans,
  demo,
  aiAvailable,
  loading,
  error,
  retry,
  edit,
  follow,
  missing,
  profileImageUrl,
}: Props) {
  const [failedImageUrl, setFailedImageUrl] = useState<string>();
  const reduced = useReducedMotion();
  const readiness=weeklyReadiness(history,Object.fromEntries(records),c.semester);
  const unplanned=c.courseAttendance.filter(c=>!plans.some(p=>p.courseCode===c.courseCode&&p.countsThroughWeek!=null));
  const gradient = useId().replace(/:/g, "");
  const [chosen, select] = useState<number | null>(null);
  const last = runs.find(r => r.week === chosen) ?? runs.at(-1);
  const report = history.find(r => r.week === last?.week);
  const previous = last ? runs.find(r => r.week === last.week - 1) : undefined;
  const delta = last && previous ? (last.score - previous.score) * 100 : null;
  const recovered =
    !!last && !last.active && runs.some(r => r.week < last.week && r.active);
  const status = !last
    ? readiness.reason==="gpa"?"Semester 1 GPA needed":readiness.reason==="semester"?"Model not available":"Weekly setup needed"
    : last.active
      ? "Review active"
      : last.score >= model.threshold
        ? "Watch this week"
        : recovered
          ? "Review cleared"
          : "On track this week";
  const latest = records[0]?.[1];
  const cgpa = number(latest?.cgpa) ?? c.cgpa;
  const gpa = number(latest?.gpa) ?? c.gpa;
  const rates = c.courseAttendance.flatMap(course => {
    const plan = plans.find(p => p.courseCode === course.courseCode);
    const rate = plan
      ? calculatePlan(plan).current
      : course.attendancePercentage;
    return rate == null ? [] : [rate];
  });
  const attendance = rates.length
    ? rates.reduce((a, b) => a + b, 0) / rates.length
    : null;
  const figures = last
    ? [
        "Experimental synthetic Semester 2 model estimates a simulated semester mark below 50; not failure, dropout or an exam eligibility decision.",
        `Week ${last.week}: ${report?.courses.length ?? 0} of ${c.courseAttendance.length} courses reported; estimate ${percentage(last.score * 100)}, weekly mean attendance ${percentage(last.rate * 100)}, recent mean ${percentage(last.recent * 100)}, Semester 1 GPA ${last.gpa}.`,
        `Review threshold ${Math.round(model.threshold * 100)}%; two consecutive high weeks activate review, two low weeks clear it. Current state: ${status}.`,
        ...(previous
          ? [`Previous week's estimate ${percentage(previous.score * 100)}.`]
          : []),
      ]
    : [];
  const chart = runs
    .filter(r => !last || r.week <= last.week)
    .map(r => ({
      week: `W${r.week}`,
      risk: Number((r.score * 100).toFixed(1)),
    }));
  return (
    <div className="student-overview">
      <motion.section
        className="so-banner"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        aria-label="Your student profile"
      >
        <span className="so-avatar">
          {profileImageUrl && failedImageUrl !== profileImageUrl ? (
            <img src={profileImageUrl} alt="Your account profile photo" onError={() => setFailedImageUrl(profileImageUrl)} />
          ) : (
            <MotionUserRound
              size={36}
              strokeWidth={1.5}
              aria-hidden="true"
              initial={reduced ? false : { scale: 0.88, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
            />
          )}
        </span>
        <div className="so-identity">
          <span className="so-eyebrow">AIU / YOUR LEARNING JOURNEY</span>
          <h1>Welcome back, <span className="so-greeting-name">{c.preferredName || c.fullName.split(" ")[0]}</span></h1>
          <p className="so-welcome-note">Review today&apos;s priorities and stay on track.</p>
          <strong>{c.fullName}</strong>
          <p>
            {c.studentId} <span>·</span> {c.programme}
          </p>
          <div className="so-meta">
            <span>
              <Globe2 size={15} />
              {c.country?.trim() ||
                profileCountry(c.studentId, !!demo, c.country)}
            </span>
            <span>Year {studyYearForSemester(c.semester)}</span>
            <span>{c.courseAttendance.length} current courses</span>
          </div>
        </div>
        <div className="so-semester">
          <div>
            <small>CURRENT SEMESTER</small>
            <strong>{c.semester}</strong>
          </div>
          <div className="so-banner-actions">
            <button onClick={edit}>
              <Pencil size={14} />
              Edit semester
            </button>
            <a href="#student/settings">View profile</a>
          </div>
        </div>
      </motion.section>
      <section className="so-summary" aria-label="Academic summary">
        <h2>Academic summary</h2>
        {[
          ["CGPA", cgpa?.toFixed(2)],
          ["Latest GPA", gpa?.toFixed(2)],
          ["Attendance", attendance == null ? null : percentage(attendance)],
          ["Credits earned", latest?.cumulativeCredits],
        ].map(([label, value]) => (
          <div
            key={label}
            title={
              label === "Attendance"
                ? "Mean of the latest recorded course attendance percentages"
                : undefined
            }
          >
            <span>{label}</span>
            <strong>{value ?? "—"}</strong>
          </div>
        ))}
        <a href="#student/results">
          View results <ArrowUpRight size={15} />
        </a>
      </section>
      <section className="so-priority" aria-label="Your next action">
        <div className="so-priority-icon"><MotionTargetIcon /></div>
        <div><span>YOUR NEXT MOVE</span><h2>{follow?"Follow through with your advisor":missing.length?"Complete your academic picture":"Keep your weekly progress current"}</h2><p>{follow|| (missing.length?`Add ${missing[0]} to connect your academic history.`:"A short attendance check-in keeps your progress and recovery plans up to date.")}</p></div>
        <a href={follow?"#student/advisor":missing.length?"#student/results/past":"#student/attendance/weekly"}>{follow?"View follow-up":missing.length?"Add previous results":"Record this week"}<ArrowUpRight size={17}/></a>
      </section>
      <div className="so-main-grid">
        <section className="so-card so-outlook" aria-labelledby="so-outlook-title">
          <header><div><h2 id="so-outlook-title">My progress</h2><p>Semester 2 completion outlook</p></div></header>
          {predictionPanel}
        </section>
        <aside className="so-card so-context" aria-label="Understanding your completion estimate">
          <div className="so-alert"><ShieldCheck size={25} aria-hidden="true"/><div><h3>Advisor feedback</h3><p>{follow || "No new feedback."}</p></div><a href="#student/advisor">Open feedback <ArrowUpRight size={15}/></a></div>
          <a
            className="so-next"
            href={
              follow
                ? "#student/advisor"
                : missing.length
                  ? "#student/results"
                  : "#student/attendance"
            }
          >
            <span>NEXT ACTION</span>
            <strong>
              {follow ||
                (missing.length
                  ? `Add ${missing[0]} results`
                  : "Update weekly attendance")}
            </strong>
            <ArrowUpRight size={18} />
          </a>
        </aside>
      </div>
      <AttendanceWhatIf current={c} plans={plans} />

    </div>
  );
}
