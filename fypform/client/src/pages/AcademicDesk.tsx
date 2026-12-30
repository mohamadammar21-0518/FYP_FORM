import { PredictionPanel } from "./ProgressSupport";
import { StudentOverview } from "./StudentOverview";
import { useDesktopPageMotion } from "@/hooks/useDesktopPageMotion";
import { useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  ArrowRight,
  Target,
  BookOpen,
  FileUp,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { trpc } from "@/lib/trpc";
import { grades, studyYearForSemester } from "@shared/courses";
import { academicGoal } from "@shared/academicGoal";
import type { CurrentSemester, PreviousResult } from "@shared/studentPortal";
import "./academic-desk.css";

type Client = ReturnType<typeof trpc.createClient>;
type Replay = Awaited<ReturnType<Client["progress"]["cfgsReplay"]["query"]>>;
type Props = {
  client: Client;
  current: CurrentSemester;
  records: [string, PreviousResult][];
  demo?: Replay;
  owner: string;
  home: boolean;
  tab: string;
  change: (tab: string) => void;
  visit: (s: "advisor" | "support" | "attendance") => void;
  edit: () => void;
  missing: string[];
  follow?: string | null;
  profileImageUrl?: string;
};
const percent = (x: number | null | undefined) =>
  x == null ? "No report" : Number(x.toFixed(1)) + "%";
const tabs = ["Current semester", "Past results", "Trends", "Goal planner"];
const numeric = (s?: string) => (s?.trim() && Number.isFinite(+s) ? +s : null);
function Goal({
  cgpa,
  credits,
  upcoming,
}: {
  cgpa: number | null;
  credits: number | null;
  upcoming: number | null;
}) {
  const [base, B] = useState(cgpa?.toString() ?? "");
  const [prior, P] = useState(credits?.toString() ?? "");
  const [next, N] = useState(upcoming?.toString() ?? "");
  const [goal, G] = useState(Math.min(4, (cgpa ?? 3.3) + 0.2).toFixed(2));
  const out = base && goal ? academicGoal(+base, +prior, +next, +goal) : null;
  return (
    <div className="ad-grid">
      <section className="ad-box">
        <small>WHAT-IF CALCULATOR</small>
        <h2>Plan your next CGPA</h2>
        <p>
          Use credits that count toward your CGPA. Earned credits may exclude
          failed attempts.
        </p>
        <div className="ad-inputs">
          <label>
            Starting CGPA
            <input
              type="number"
              min="0"
              max="4"
              step=".01"
              value={base}
              onChange={e => B(e.target.value)}
            />
          </label>
          <label>
            Prior counted credits
            <input
              type="number"
              min="0"
              value={prior}
              onChange={e => P(e.target.value)}
            />
          </label>
          <label>
            Upcoming credits
            <input
              type="number"
              min="0"
              value={next}
              onChange={e => N(e.target.value)}
            />
          </label>
          <label>
            Target CGPA
            <input
              type="number"
              step=".01"
              min="0"
              max="4"
              value={goal}
              onChange={e => G(e.target.value)}
            />
          </label>
        </div>
        <input
          aria-label="Adjust CGPA goal"
          type="range"
          min="0"
          max="4"
          step=".01"
          value={goal}
          onChange={e => G(e.target.value)}
        />
        <p>
          Planning only · Assumes a 4.00 scale, with no grade replacements or
          excluded credits. Your records stay unchanged.
        </p>
      </section>
      <section className="ad-box ad-ink" aria-live="polite">
        <Target />
        <h2>Required semester GPA</h2>
        {out ? (
          <>
            <strong className="ad-big">
              {out.possible ? out.required.toFixed(2) : "Above 4.00"}
            </strong>
            <p>
              {out.possible
                ? "Minimum estimate rounded up to two decimals."
                : "This target needs more credits or another semester."}
            </p>
            <hr />
            <p>Highest projected CGPA with a 4.00 semester</p>
            <h2>{out.maximum.toFixed(3)}</h2>
          </>
        ) : (
          <p>
            Enter both credit totals above zero and grades between 0 and 4 to
            calculate a target.
          </p>
        )}
      </section>
    </div>
  );
}
export function AcademicDesk({
  current: c,
  records,
  demo,
  owner,
  home,
  tab,
  change,
  visit,
  edit,
  client,
  missing,
  follow,
  profileImageUrl,
}: Props) {
  const motionScope = useDesktopPageMotion(tab);
  const [focus, F] = useState(0),
    [selected, S] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const scope = [
    owner,
    c.studentId,
    c.intakeYear,
    c.semester,
    JSON.stringify(c.courseAttendance),
  ];
  const reports = useQuery({
    queryKey: ["desk-weekly", ...scope],
    queryFn: () => client.progress.mine.query(),
    enabled: !demo,
    refetchInterval:10000,
    retry: false,
  });
  const plans = useQuery({
    queryKey: ["desk-plans", ...scope],
    queryFn: () => demo?client.progress.replayPlans.query({number:Number(c.studentId.slice(-3))}):client.progress.planMine.query(),
    refetchInterval:10000,
    retry: false,
  });
  const weeks = demo?.history ?? reports.data?.weekly ?? [];
  const data = plans.data ?? [];
  const courses = c.courseAttendance.map(course => {
    const plan = data.find(x => x.data.courseCode === course.courseCode);
    return {
      ...course,
      plan,
      rate: plan ? plan.calculation.current : course.attendancePercentage,
    };
  });
  const active = courses[focus] ?? courses[0];
  const latest = records[0]?.[1],
    cgpa = numeric(latest?.cgpa) ?? c.cgpa;
  const complete =
    records.length > 0 &&
    !missing.length &&
    records.every(([, v]) => (numeric(v.countedCredits) ?? 0) > 0);
  const credits = complete
    ? records.reduce((a, [, v]) => a + Number(v.countedCredits), 0)
    : null;
  const upcoming = courses.every(x => x.credits)
    ? courses.reduce((a, x) => a + x.credits!, 0)
    : null;
  const sheet = records[selected] ?? records[0];
  const history = weeks.slice(0, 6).reverse();
  const detail = (
    <dialog className="ad-dialog" ref={dialog}>
      <button aria-label="Close course" onClick={() => dialog.current?.close()}>
        <X />
      </button>
      {active && (
        <>
          <small>
            {active.courseCode} · {c.semester}
          </small>
          <h2>{active.courseName}</h2>
          <p>
            {active.credits
              ? active.credits + " credits"
              : "Credits not recorded"}{" "}
            · Attendance {percent(active.rate)}
          </p>
          {active.plan && (
            <p>
              {active.plan.data.attended} of {active.plan.data.held}{" "}
              {active.plan.data.unit} attended.{" "}
              {active.plan.calculation.possible
                ? active.plan.calculation.needed + " more needed to reach 80%."
                : "Discuss your remaining options with your advisor."}
            </p>
          )}
          <h3>Weekly reports</h3>
          {history.some(w =>
            w.courses.some(
              v => v.code === active.courseCode && v.attendance != null
            )
          ) ? (
            history.map(w => (
              <p key={w.week}>
                Week {w.week} ·{" "}
                {percent(
                  w.courses.find(v => v.code === active.courseCode)?.attendance
                )}
              </p>
            ))
          ) : (
            <p>No weekly reports for this course yet.</p>
          )}
          <h3>Previous attempts</h3>
          {records.some(([, v]) =>
            v.courses.some(x => x.code.toUpperCase() === active.courseCode)
          ) ? (
            records.map(([k, v]) => {
              const x = v.courses.find(
                x => x.code.toUpperCase() === active.courseCode
              );
              return (
                x && (
                  <p key={k}>
                    {k} · {x.grade}
                  </p>
                )
              );
            })
          ) : (
            <p>No earlier grade recorded.</p>
          )}
          <button
            className="ad-button"
            onClick={() => {
              dialog.current?.close();
              visit("attendance");
            }}
          >
            Open attendance <ArrowRight size={16} />
          </button>
        </>
      )}
    </dialog>
  );
  const list = (
    <div className={home ? "ad-list" : "ad-course-grid"}>
      {courses.map((v, i) => (
        <button
          key={v.courseCode}
          className="ad-course"
          data-tone={i % 4}
          onClick={() => {
            F(i);
            dialog.current?.showModal();
          }}
        >
          <span className="ad-cover">
            <BookOpen size={20} />
            {v.courseCode}
            <ArrowUpRight size={16} />
          </span>
          <span className="ad-line">
            <b>{v.courseName}</b>
            <strong>{percent(v.rate)}</strong>
          </span>
          <span className="ad-track">
            <motion.i
              initial={{ width: 0 }}
              animate={{ width: (v.rate ?? 0) + "%" }}
              data-low={v.rate != null && v.rate < 80}
            />
          </span>
          {!home && (
            <span>
              {v.credits ? v.credits + " credits · " : ""}
              {v.rate == null
                ? "Add attendance"
                : v.rate < 80
                  ? "Below 80% · Review"
                  : "At or above 80%"}
            </span>
          )}
        </button>
      ))}
    </div>
  );
  if (home)
    return (
      <StudentOverview
        predictionPanel={demo ? <div className="completion-snapshot">
          <div className="completion-score-row"><div><span className="completion-kicker">COMPLETION OUTLOOK</span><strong className="completion-score">{demo.prediction?.probability == null ? "Unavailable" : (demo.prediction.probability * 100).toFixed(1) + "%"}</strong><p>Estimated chance of not completing<br/>all enrolled Semester 2 units</p></div><div className="completion-status"><span>{demo.prediction?.probability == null ? "Records needed" : demo.prediction.review ? "Above threshold" : "Below threshold"}</span><small>Research threshold · 93.6%</small></div></div>
          <div className="completion-inputs"><div><span>Semester 1 courses</span><strong>{records.find(([period])=>period.endsWith(" Semester 1"))?.[1].courses.length ?? "—"}</strong></div><div><span>Recorded completion</span><strong>{demo.prediction?.evidence[1]?.replace("Course completion fraction: ","").replace(".","") ?? "—"}</strong></div><div><span>Model source</span><strong>UCI university records</strong></div></div>
          <p className="completion-note">External estimate · Not validated for AIU.</p>
          <details className="completion-explanation"><summary>Prediction details</summary><div><p>{demo.prediction?.message}</p>{demo.prediction?.evidence.map(text=><p key={text}>{text}</p>)}<p>Being below the research threshold does not mean the probability is low or that every unit will be completed.</p></div></details>
          <a className="completion-details-link" href="#student/support">View progress <ArrowUpRight size={15} aria-hidden="true"/></a>
        </div> : <PredictionPanel client={client} />}
        profileImageUrl={profileImageUrl}
        current={c}
        records={records}
        runs={demo?.runs ?? reports.data?.runs ?? []}
        history={weeks}
        plans={data.map(p => ({...p.data,countsThroughWeek:p.sync.throughWeek,awaitingWeek:p.sync.awaitingWeek}))}
        demo={demo ? Number(c.studentId.slice(-3)) : undefined}
        aiAvailable={demo?.aiAvailable}
        loading={!demo && reports.isPending}
        error={!demo && reports.isError}
        retry={() => void reports.refetch()}
        edit={edit}
        missing={missing}
        follow={follow}
      />
    );
  const entries = records.flatMap(([, v]) => v.courses);
  const counts = [...new Set([...grades, ...entries.map(x => x.grade)])].map(
    grade => ({ grade, n: entries.filter(x => x.grade === grade).length })
  );
  return (
    <div className="ad" ref={motionScope}>
      {detail}
      <div className="ad-line ad-title">
        <div>
          <small>
            {c.programme} · {c.semester}
          </small>
          <h1>Academic records</h1>
        </div>
        <button className="ad-button" onClick={edit}>
          Edit semester{" "}
          <ArrowUpRight size={16} />
        </button>
      </div>
      <nav aria-label="Academic sections">
        {tabs.map(t => (
          <button
            key={t}
            aria-current={t === tab ? "page" : undefined}
            onClick={() => change(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === tabs[0] && (
        <>
          <div className="ad-line">
            <h2>{courses.length} current courses</h2>
            <button onClick={() => change(tabs[1])}>
              <FileUp size={16} /> Import results
            </button>
          </div>
          {list}
          <section className="ad-box">
            <h2>Semester details</h2>
            <p>
              {c.school} · {c.programme}
            </p>
            <p>
              Intake {c.intakeYear} · {c.studentAdvisor}
            </p>
            <button onClick={() => visit("attendance")}>
              Manage class counts and timetable <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </section>
        </>
      )}
      {tab === tabs[1] && (
        <section className="past-results" aria-label="Saved academic history">
          <header className="past-results-header"><div><small>YOUR ACADEMIC HISTORY</small><h2>Every semester, clearly recorded</h2><p>Explore completed courses and reviewed grades. Current-semester courses stay separate.</p></div><button className="ad-button" onClick={()=>document.getElementById("past-result-import")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"})}><FileUp size={16}/>Add a result sheet</button></header>
          <div className="past-results-stats"><div><small>Saved semesters</small><strong>{records.length}</strong></div><div><small>Recorded course attempts</small><strong>{entries.length}</strong></div><div><small>Latest saved CGPA</small><strong>{latest?.cgpa||"—"}<span> / 4.00</span></strong></div></div>
          {missing.length>0&&<aside className="past-results-missing"><strong>Complete your history</strong><p>Still to add: {missing.join(", ")}. Upload a PDF or enter available results manually below.</p></aside>}
          {sheet?<div className="past-results-workspace">
            <nav className="past-results-periods" aria-label="Saved result semesters">{records.map(([period,result],index)=><button key={period} aria-pressed={sheet[0]===period} onClick={()=>S(index)}><strong>{period.split(" ").slice(1).join(" ")}</strong><span>{period.slice(0,9)}</span><small>{result.courses.length} courses · GPA {result.gpa||"—"}</small></button>)}</nav>
            <article className="past-results-sheet"><header><div><small>REVIEWED RECORD</small><h3>{sheet[0]}</h3><p>{sheet[1].programme||c.programme}</p></div><span className="past-results-saved">Saved</span></header>
              <div className="past-results-scores"><div><small>Semester GPA</small><strong>{sheet[1].gpa||"—"}</strong></div><div><small>Cumulative GPA</small><strong>{sheet[1].cgpa||"—"}</strong></div><div><small>Recorded attendance</small><strong>{percent(sheet[1].attendance)}</strong></div></div>
              <div className="past-results-table" role="region" aria-label="Saved course grades" tabIndex={0}><table><thead><tr><th>Course</th><th>Credits</th><th>Grade</th></tr></thead><tbody>{sheet[1].courses.map((course,index)=><tr key={course.code+index}><td><strong>{course.name}</strong><small>{course.code}</small></td><td>{course.credits??"—"}</td><td><span className="past-results-grade" data-fail={course.grade==="F"}>{course.grade||"—"}</span></td></tr>)}</tbody></table></div>
              <dl className="past-results-credits"><div><dt>Registered units</dt><dd>{sheet[1].registeredUnits||"—"}</dd></div><div><dt>Counted credits</dt><dd>{sheet[1].countedCredits||"—"}</dd></div><div><dt>Cumulative credits earned</dt><dd>{sheet[1].cumulativeCredits||"—"}</dd></div></dl>
              <p className="past-results-footnote">Values come from saved result sheets. A missing value is shown as —, never zero. Each saved course attempt is listed separately.</p>
            </article>
          </div>:<div className="past-results-empty"><BookOpen size={32}/><h3>Your academic history starts here</h3><p>Add an earlier result sheet to see its courses, credits, GPA and CGPA. Review extracted values before saving.</p></div>}
        </section>
      )}
      {tab === tabs[2] && (
        <section className="ad-box">
          <h2>Grades across saved results</h2>
          <p>
            {entries.length} course entries · Each recorded attempt counts once.
          </p>
          <div className="ad-hist ad-grades">
            {counts.map(v => (
              <div key={v.grade}>
                <b>{v.n}</b>
                <i
                  style={{
                    height:
                      (v.n / Math.max(1, ...counts.map(x => x.n))) * 100 + "%",
                  }}
                />
                <span>{v.grade}</span>
              </div>
            ))}
          </div>
          {records.length < 2 && (
            <p>Two saved semesters are needed to show a GPA change.</p>
          )}
        </section>
      )}
      {tab === tabs[3] && (
        <Goal cgpa={cgpa} credits={credits} upcoming={upcoming} />
      )}
    </div>
  );
}
