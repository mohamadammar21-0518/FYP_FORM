import { useId, useState, type FormEvent } from "react";
import { ArrowRight, Minus, Plus } from "lucide-react";
import {motion,useReducedMotion} from "framer-motion";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { trpc } from "@/lib/trpc";
import type { CurrentSemester } from "@shared/studentPortal";
import { progressInput, type weeklyHistory } from "@shared/progress";
import { signalInboxChange } from "./Consultations";
import "./weekly-class-report.css";

type Counts = { held: string; attended: string };
export function WeeklyClassReport({
  client,
  current,
  demo,
  history = [],
}: {
  client: ReturnType<typeof trpc.createClient>;
  current: CurrentSemester;
  demo?: number;
  history?: ReturnType<typeof weeklyHistory>;
}) {
  const cache = useQueryClient(),
    id = useId();
  const reduced=useReducedMotion();
  const [showHistory,setShowHistory]=useState(false);
  const [selectedWeek, selectWeek] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, Record<string, Counts>>>(
    {}
  );
  const [dates, setDates] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const plans = useQuery({
    queryKey: ["weekly-report-plans", current.studentId, demo],
    queryFn: () =>
      demo
        ? client.progress.replayPlans.query({ number: demo })
        : client.progress.planMine.query(),
    refetchInterval: 10000,
  });
  const maxWeek = Math.min(
    52,
    Math.max(
      ...(plans.data?.length
        ? plans.data.map(p => p.data.teachingWeeks ?? 14)
        : [14]),
      ...history.map(h => h.week)
    )
  );
  const nextWeek =
    Array.from({ length: maxWeek }, (_, i) => i + 1).find(
      week => !history.some(h => h.week === week)
    ) ?? maxWeek;
  const week = selectedWeek ?? nextWeek,
    existing = history.find(h => h.week === week);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date());
  const date = dates[week] ?? existing?.date ?? today;
  const values = Object.fromEntries(
    current.courseAttendance.map(c => {
      const saved = existing?.courses.find(row => row.code === c.courseCode);
      return [
        c.courseCode,
        drafts[week]?.[c.courseCode] ?? {
          held: saved?.held == null ? "" : String(saved.held),
          attended: saved?.attended == null ? "" : String(saved.attended),
        },
      ];
    })
  ) as Record<string, Counts>;
  const ready = (code: string) => {
    const plan = plans.data?.find(p => p.data.courseCode === code);
    return !!plan && plan.data.unit === "classes" && !plan.sync.legacy;
  };
  const missing = current.courseAttendance.filter(c => !ready(c.courseCode));
  function change(code: string, patch: Partial<Counts>) {
    selectWeek(week);
    setNotice("");
    setError("");
    save.reset();
    setDrafts(old => ({
      ...old,
      [week]: { ...old[week], [code]: { ...values[code], ...patch } },
    }));
  }
  const entered = current.courseAttendance.filter(
    c =>
      ready(c.courseCode) &&
      values[c.courseCode].held !== "" &&
      values[c.courseCode].attended !== ""
  ).length;
  const validCounts=Object.entries(values).filter(([code,v])=>ready(code)&&v.held!==""&&v.attended!==""&&Number.isInteger(+v.held)&&Number.isInteger(+v.attended)&&+v.held>=0&&+v.attended>=0&&+v.attended<=+v.held);
  const totalHeld=validCounts.reduce((n,[,v])=>n+Number(v.held),0), totalAttended=validCounts.reduce((n,[,v])=>n+Number(v.attended),0);
  const save = useMutation({
    mutationFn: (input: Parameters<typeof client.progress.save.mutate>[0]) =>
      demo
        ? client.progress.saveReplayReport.mutate({ ...input, number: demo })
        : client.progress.save.mutate(input),
    onSuccess: (_result, input) => {
      setNotice(
        `Week ${input.week} saved. Class totals, predictions and advisor alerts are being refreshed.`
      );
      void cache.invalidateQueries();
      signalInboxChange();
    },
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice("");
    setError("");
    selectWeek(week);
    if (!entered) {
      setError("Enter held and attended counts for at least one course.");
      return;
    }
    const courses = current.courseAttendance.map(c => {
      const input = values[c.courseCode],
        previous = existing?.courses.find(row => row.code === c.courseCode);
      if(!ready(c.courseCode)&&previous)return {code:c.courseCode,credits:previous.credits,repeat:previous.repeat,attendance:previous.attendance,held:previous.held,attended:previous.attended};
      const held =
          !ready(c.courseCode) || input.held === ""
            ? undefined
            : Number(input.held),
        attended =
          !ready(c.courseCode) || input.attended === ""
            ? undefined
            : Number(input.attended);
      return {
        code: c.courseCode,
        credits: previous?.credits ?? c.credits ?? null,
        repeat: previous?.repeat ?? false,
        attendance:
          held === undefined && previous?.held === undefined
            ? (previous?.attendance ?? null)
            : null,
        held,
        attended,
      };
    });
    const parsed = progressInput.safeParse({ week, date, courses });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    save.mutate(parsed.data);
  }
  return (
    <section
      className="weekly-class-report wcr"
      aria-labelledby={id + "-title"}
    >
      <header className="wcr-heading">
        <div>
          <span>YOUR WEEKLY CHECK-IN</span>
          <h2 id={id + "-title"}>How did classes go this week?</h2>
          <p>
            Enter what happened this week. Totals and advisor updates follow
            automatically.
          </p>
        </div>
        <a href="#student/attendance/timetable">Course plans <ArrowRight size={16} aria-hidden="true" /></a>
      </header>
      {plans.isError && (
        <p role="alert" className="wcr-warning">
          Could not load course plans.{" "}
          <button onClick={() => void plans.refetch()}>Try again</button>
        </p>
      )}
      {plans.isPending && <p role="status">Loading your course plans…</p>}
      {!plans.isPending && !plans.isError && missing.length > 0 && (
        <p className="wcr-warning" role="status">
          Set up a class plan for {missing.map(c => c.courseCode).join(", ")} to
          report those courses.{" "}
          <a href="#student/attendance/timetable">Open course plans <ArrowRight size={16} aria-hidden="true" /></a>
        </p>
      )}
      <form onSubmit={submit}>
        <fieldset disabled={save.isPending || plans.isPending || plans.isError}>
          <div className="wcr-period">
            <label>
              Teaching week
              <select
                value={week}
                onChange={e => {
                  selectWeek(Number(e.target.value));
                  setNotice("");
                  setError("");
                  save.reset();
                }}
              >
                {Array.from({ length: maxWeek }, (_, i) => i + 1).map(w => (
                  <option key={w} value={w}>
                    Week {w}
                    {history.some(h => h.week === w) ? " · Saved" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Report date
              <input
                type="date"
                required
                max={today}
                value={date}
                onChange={e => {
                  selectWeek(week);
                  setDates(old => ({ ...old, [week]: e.target.value }));
                }}
              />
            </label>
            <span className="wcr-mode">
              {existing ? "Editing a saved week" : "New weekly report"}
            </span>
          </div>
          <div className="wcr-week-summary" aria-live="polite"><div><small>Courses completed</small><strong>{validCounts.length}<span> / {current.courseAttendance.length}</span></strong></div><div><small>Classes attended / held</small><strong>{totalAttended}<span> / {totalHeld}</span></strong></div><div><small>Attendance entered this week</small><strong>{totalHeld?Number((100*totalAttended/totalHeld).toFixed(1))+"%":"—"}</strong></div><p>Summary of valid entries only. This is attendance, not your ML risk score.</p><div className="wcr-completion" role="progressbar" aria-label="Weekly report completion" aria-valuemin={0} aria-valuemax={current.courseAttendance.length} aria-valuenow={validCounts.length}><motion.div initial={false} animate={{width:(validCounts.length/Math.max(1,current.courseAttendance.length)*100)+"%"}} transition={{duration:reduced?0:.35}}/></div></div>
          <div className="wcr-history-visual"><button type="button" aria-expanded={showHistory} onClick={()=>setShowHistory(v=>!v)}>{showHistory?"Hide weekly comparison":"Compare with saved weeks"}<span>{history.length} saved weeks</span></button>{showHistory&&<div className="wcr-history-bars" role="group" aria-label="Saved weekly attendance comparison">{history.slice(0,6).reverse().map(h=>{const counts=h.courses.filter(c=>c.held!==undefined&&c.attended!==undefined);const held=counts.reduce((n,c)=>n+c.held!,0),attended=counts.reduce((n,c)=>n+c.attended!,0);const percent=held?100*attended/held:null;return <button key={h.week} type="button" aria-label={"Edit Week "+h.week+", "+(percent===null?"no held class counts":Number(percent.toFixed(1))+"% attendance")} onClick={()=>{selectWeek(h.week);setNotice("");setError("");save.reset()}}><span>W{h.week}</span><div><motion.i initial={false} animate={{width:(percent??0)+"%"}} transition={{duration:reduced?0:.4}}/></div><strong>{percent===null?"—":Number(percent.toFixed(1))+"%"}</strong></button>})}{!history.length&&<p>Saved weekly reports will appear here.</p>}<small>Based on courses with saved class counts. Select a week to review or correct it.</small></div>}</div>
          <p className="wcr-help">
            Held = classes that took place. Attended = classes you went to. Use
            0 and 0 if no class was held.
          </p>
          <div className="wcr-columns" aria-hidden="true">
            <span>Course</span>
            <span>Held</span>
            <span>Attended</span>
            <span>This week</span>
          </div>
          <div className="wcr-rows">
            {current.courseAttendance.map((c, i) => {
              const input = values[c.courseCode],
                held = Number(input.held),
                attended = Number(input.attended);
              const complete = input.held !== "" && input.attended !== "",
                invalid =
                  complete &&
                  (!Number.isInteger(held) ||
                    !Number.isInteger(attended) ||
                    held < 0 ||
                    attended < 0 ||
                    attended > held);
              const plan = plans.data?.find(
                  p => p.data.courseCode === c.courseCode
                ),
                available = ready(c.courseCode),
                rate =
                  complete && !invalid && held > 0
                    ? (100 * attended) / held
                    : null;
              return (
                <motion.div
                  className="wcr-row"
                  initial={reduced?false:{opacity:0,y:12}}
                  animate={{opacity:1,y:0}}
                  transition={{duration:.25,delay:reduced?0:i*.04}}
                  whileHover={reduced?undefined:{y:-2}}
                  role="group"
                  aria-label={c.courseName + " · " + c.courseCode}
                  key={c.courseCode}
                  data-invalid={invalid}
                >
                  <div className="wcr-course">
                    <strong>
                      {c.courseName.replace(c.courseCode + " – ", "")}
                    </strong>
                    <small>
                      {c.courseCode}
                      {plan?.data.classesPerWeek != null
                        ? " · Usually " + plan.data.classesPerWeek + " per week"
                        : ""}
                    </small>
                    {!plans.isPending && !plans.isError && !available && (
                      <a href="#student/attendance/timetable">
                        Set up this course
                      </a>
                    )}
                  </div>
                  <label>
                    <span>Classes that took place</span>
                    <div className="wcr-counter">
                    <button type="button" aria-label={"Decrease held classes for "+c.courseCode} disabled={!available||held<=0} onClick={()=>change(c.courseCode,{held:String(Math.max(0,held-1))})}><Minus size={16} aria-hidden="true" /></button>
                    <input
                      aria-label={"Held classes for " + c.courseCode}
                      aria-describedby={
                        invalid ? id + "-error-" + i : undefined
                      }
                      type="number"
                      min="0"
                      max="100000"
                      step="1"
                      disabled={!available}
                      required={input.attended !== ""}
                      placeholder="—"
                      value={input.held}
                      onChange={e =>
                        change(c.courseCode, { held: e.target.value })
                      }
                    />
                    <button type="button" aria-label={"Increase held classes for "+c.courseCode} disabled={!available||held>=100000} onClick={()=>change(c.courseCode,{held:String(held+1)})}><Plus size={16} aria-hidden="true" /></button>
                    </div>
                  </label>
                  <label>
                    <span>Classes you attended</span>
                    <div className="wcr-counter">
                    <button type="button" aria-label={"Decrease attended classes for "+c.courseCode} disabled={!available||attended<=0} onClick={()=>change(c.courseCode,{attended:String(Math.max(0,attended-1))})}><Minus size={16} aria-hidden="true" /></button>
                    <input
                      aria-label={"Attended classes for " + c.courseCode}
                      aria-invalid={invalid || undefined}
                      aria-describedby={
                        invalid ? id + "-error-" + i : undefined
                      }
                      type="number"
                      min="0"
                      max={input.held === "" ? 100000 : Math.max(0, held)}
                      step="1"
                      disabled={!available}
                      required={input.held !== ""}
                      placeholder="—"
                      value={input.attended}
                      onChange={e =>
                        change(c.courseCode, { attended: e.target.value })
                      }
                    />
                    <button type="button" aria-label={"Increase attended classes for "+c.courseCode} disabled={!available||input.held===""||attended>=held} onClick={()=>change(c.courseCode,{attended:String(attended+1)})}><Plus size={16} aria-hidden="true" /></button>
                    </div>
                    {available && input.held !== "" && (
                      <button
                        type="button"
                        className="wcr-all"
                        onClick={() =>
                          change(c.courseCode, { attended: input.held })
                        }
                      >
                        All attended
                      </button>
                    )}
                  </label>
                  <output
                    className="wcr-rate"
                    data-low={rate != null && rate < 80}
                  >
                    <strong>
                      {invalid
                        ? "Check counts"
                        : rate == null
                          ? complete
                            ? "No classes"
                            : "—"
                          : Number(rate.toFixed(1)) + "%"}
                    </strong>
                    <small>
                      {rate == null ? "" : attended + " of " + held}
                    </small>
                  </output>
                  <div className="wcr-quick"><button type="button" disabled={!available} onClick={()=>change(c.courseCode,{held:"0",attended:"0"})}>No class this week</button><span>{complete&&!invalid?"Ready to save":"Enter both counts"}</span></div>
                  <div className="wcr-course-visual" aria-label={rate===null?"No attendance percentage yet":Number(rate.toFixed(1))+"% attended; "+Number((100-rate).toFixed(1))+"% missed"}><div className="wcr-stack" data-empty={rate===null}><motion.div initial={false} animate={{width:(rate??0)+"%"}} transition={{duration:reduced?0:.35}}/><i title="80% planning guide"/></div><small>{rate===null?"Your attendance visual appears when both counts are entered":attended+" attended · "+(held-attended)+" missed"}<span>80% guide</span></small></div>
                  {invalid && (
                    <p
                      role="status"
                      id={id + "-error-" + i}
                      className="wcr-row-error"
                    >
                      Attended cannot exceed held. Enter whole, non-negative
                      counts.
                    </p>
                  )}
                </motion.div>
              );
            })}
          </div>
          <footer className="wcr-submit">
            <p>
              {entered} of {current.courseAttendance.length} courses entered.
              Only enter counts you know.
              {existing &&
                " Saving updates this week; it does not add the classes twice."}
            </p>
            <button type="submit" disabled={save.isPending || entered === 0}>
              {save.isPending
                ? "Saving…"
                : existing
                  ? "Update week " + week
                  : "Save week " + week}
            </button>
          </footer>
        </fieldset>
      </form>
      {notice && (
        <p className="wcr-success" role="status">
          {notice}
        </p>
      )}
      {(error || save.error) && (
        <p className="wcr-warning" role="alert">
          {error || save.error?.message}
        </p>
      )}
      <aside className="wcr-guidance"><strong>Your weekly check-in</strong><p>Save actual classes held and attended. Correcting a saved week updates the existing report; missing weeks pause cumulative totals.</p><a href="#student/support">Explore your progress <ArrowRight size={16} aria-hidden="true" /></a></aside>
    </section>
  );
}
