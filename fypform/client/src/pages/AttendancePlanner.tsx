import "./attendance-planner.css";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  NotebookTabs,
  FileUp,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useDesktopPageMotion } from "@/hooks/useDesktopPageMotion";
import { useReducedMotion } from "framer-motion";
import DataTable from "@/components/DataTable";
import { useId, useState, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { trpc } from "@/lib/trpc";
import {
  attendancePlanInput,
  calculatePlan,
  scheduledClasses,
} from "@shared/attendancePlan";
function RecoverySlider({
  total,
  held,
  attended,
  unit,
}: import("@shared/attendancePlan").AttendancePlan) {
  const { needed, remaining } = calculatePlan({ total, held, attended });
  const [future, setFuture] = useState(Math.min(needed, remaining));
  if (!remaining) return null;
  const projected = (100 * (attended + future)) / total;
  return (
    <details className="ap-scenario">
      <summary>Try a future-attendance scenario</summary>
      <label>
        Attend {future} of the {remaining} remaining {unit}
        <input
          aria-label="Future attendance scenario"
          type="range"
          min={0}
          max={remaining}
          value={future}
          onChange={e => setFuture(e.target.valueAsNumber)}
        />
      </label>
      <output aria-live="polite">
        <strong>{projected.toFixed(1)}%</strong> at semester end ·{" "}
        {attended + future} attended out of {total} {unit}
      </output>
      <p>
        {future >= needed
          ? "This scenario meets the 80% semester target."
          : "This scenario finishes below the 80% semester target."}{" "}
        Moving the slider does not change your saved attendance.
      </p>
    </details>
  );
}

export function AttendancePlanner({
  client,
  accountId,
  studentId,
  courses = [],
  practice = false,
  demo,
}: {
  practice?: boolean;
  demo?: number;
  client?: ReturnType<typeof trpc.createClient>;
  accountId?: string;
  studentId?: string;
  courses?: { courseCode: string; courseName: string }[];
}) {
  const editorRef = useRef<HTMLElement>(null);
  const editorId = useId();
  const reducedMotion = useReducedMotion();
  const [editorOpen, setEditorOpen] = useState(false);
  const [activePlan, setActivePlan] = useState("");
  const planMotion = useDesktopPageMotion(activePlan);
  const [editing, setEditing] = useState<
    import("@shared/attendancePlan").AttendancePlan | null
  >(null);
  const cache = useQueryClient();
  const [weeks, setWeeks] = useState("14");
  const [unit, setUnit] = useState("classes");
  const [manual, setManual] = useState(false);
  const [scheduleCourses, setScheduleCourses] = useState<
    Record<string, string>
  >({});
  const [selectedCourse, setCourse] = useState(courses[0]?.courseCode ?? "");
  const course = selectedCourse || courses[0]?.courseCode || "";
  const weekly = scheduleCourses[course] ?? "";
  const calculated = scheduledClasses(Number(weeks), Number(weekly));
  const utils = trpc.useUtils();
  const api = client ?? utils.client;
  const [filename, setFilename] = useState(""),
    [text, setText] = useState(""),
    [notice, setNotice] = useState(""),
    [reading, setReading] = useState(false);
  const [examples, setExamples] = useState<
    import("@shared/attendancePlan").AttendancePlan[]
  >([]);
  const query = useQuery({
    enabled: !practice,
    queryKey: ["attendance-plan", demo ?? studentId ?? accountId],
    queryFn: () =>
      demo
        ? api.progress.replayPlans.query({ number: demo })
        : studentId
          ? api.progress.planAssigned.query(studentId)
          : api.progress.planMine.query(),
    refetchInterval: 10000,
  });
  const save = useMutation({
    mutationFn: (input: Parameters<typeof api.progress.savePlan.mutate>[0]) =>
      demo
        ? api.progress.saveReplayPlan.mutate({ ...input, number: demo })
        : api.progress.savePlan.mutate(input),
    onSuccess: (_result, input) => {
      setActivePlan(input.courseCode);
      setEditing(null);
      setEditorOpen(false);
      setNotice(
        "Plan saved. Your assigned advisor can see the same calculation and alerts."
      );
      void cache.invalidateQueries();
      void query.refetch();
    },
  });
  const rows = practice
    ? examples.map((data, id) => ({
        data,
        id,
        calculation: calculatePlan(data),
        sync: undefined,
        baseline: data,
      }))
    : query.data;
  const planCourses = [
    ...courses,
    ...(rows ?? [])
      .filter(
        row =>
          !courses.some(course => course.courseCode === row.data.courseCode)
      )
      .map(row => ({
        courseCode: row.data.courseCode,
        courseName: row.data.courseCode,
      })),
  ];
  const activePlanCode = planCourses.some(
    course => course.courseCode === activePlan
  )
    ? activePlan
    : planCourses[0]?.courseCode;
  const showEditor = editorOpen;
  function editPlan(plan: import("@shared/attendancePlan").AttendancePlan) {
    setActivePlan(plan.courseCode);
    setEditorOpen(true);
    setEditing(plan);
    setCourse(plan.courseCode);
    setUnit(plan.unit);
    setWeeks(String(plan.teachingWeeks ?? 14));
    setManual(plan.unit === "classes" && plan.classesPerWeek === undefined);
    setScheduleCourses(old => ({
      ...old,
      [plan.courseCode]:
        plan.classesPerWeek == null ? "" : String(plan.classesPerWeek),
    }));
    setFilename(plan.timetableName);
    setText(plan.timetableText);
    requestAnimationFrame(() =>
      editorRef.current?.scrollIntoView({
        behavior: reducedMotion ? "instant" : "smooth",
        block: "start",
      })
    );
  }
  return (
    <section className="progress-support student-panel attendance-planner">
      {practice && (
        <p role="status">
          Practice only · Use sample data. These calculations are discarded when
          you leave this tab and are never sent to an advisor.
        </p>
      )}
      <header className="ap-heading">
        <div>
          <span>YOUR COURSE PLAN</span>
          <h2>Schedule & attendance</h2>
          <p>
            Set your schedule once. Add actual attendance in Weekly reports.
          </p>
        </div>
        {!studentId && (
          <div className="ap-heading-actions">
            <button
              type="button"
              className="ap-manage-button"
              aria-expanded={showEditor}
              aria-controls={editorId}
              onClick={() => setEditorOpen(!editorOpen)}
            >
              <SlidersHorizontal size={17} aria-hidden="true" />
              {rows?.length ? "Manage plans" : "Set up a course"}
            </button>
            <a href="#student/attendance/weekly">
              Record this week <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        )}
      </header>
      {!studentId && (
        <section
          ref={editorRef}
          className="ap-editor"
          id={editorId}
          hidden={!showEditor}
          aria-labelledby={editorId + "-title"}
        >
          <header className="ap-editor-heading">
            <div>
              <NotebookTabs size={20} aria-hidden="true" />
              <span className="ap-editor-kicker">COURSE PLAN SETUP</span>
              <h3 id={editorId + "-title"}>
                {editing ? "Edit your course plan" : "Set up your course plan"}
              </h3>
              <p>Build a reliable semester baseline in three short steps.</p>
            </div>
            <button
              type="button"
              aria-label="Close course plan editor"
              onClick={() => setEditorOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <details className="ap-upload ap-upload-inline">
            <summary><FileUp size={17} aria-hidden="true" /> Have a timetable PDF? Import it here <span>Optional</span></summary>
            <p>
              PDF upload extracts text for your review. Weekly timetables do not
              establish semester totals: confirm teaching weeks, holidays,
              cancellations and replacement classes manually.{" "}
              {practice
                ? "No file or text is saved."
                : "Reviewed text is saved. The original PDF is not retained."}
            </p>
            <label>
              Timetable PDF (up to 2 MB, 10 pages)
              <input
                type="file"
                accept="application/pdf"
                disabled={reading}
                onChange={async e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setNotice("");
                  setReading(true);
                  setText("");
                  setFilename("");
                  try {
                    if (file.size > 2 * 1024 * 1024)
                      throw Error("Choose a PDF up to 2 MB.");
                    const { getDocument, GlobalWorkerOptions } = await import(
                      "pdfjs-dist"
                    );
                    const worker = await import(
                      "pdfjs-dist/build/pdf.worker.min.mjs?url"
                    );
                    GlobalWorkerOptions.workerSrc = worker.default;
                    const task = getDocument({
                      data: await file.arrayBuffer(),
                    });
                    try {
                      const pdf = await task.promise;
                      if (pdf.numPages > 10)
                        throw Error("Choose a timetable of up to 10 pages.");
                      const pages = [];
                      for (let i = 1; i <= pdf.numPages; i++) {
                        const page = await pdf.getPage(i);
                        const content = await page.getTextContent();
                        pages.push(
                          content.items
                            .filter(item => "str" in item)
                            .map(item => item.str)
                            .join(" ")
                        );
                      }
                      const extracted = pages.join("\n");
                      if (extracted.length > 30000)
                        throw Error(
                          "This timetable contains too much text. Use a shorter PDF."
                        );
                      setText(extracted);
                      setFilename(file.name.slice(0, 160));
                      setNotice(
                        extracted.trim()
                          ? "Review the extracted timetable text, then enter the confirmed course totals."
                          : "This scanned PDF has no readable text. Enter its class totals manually; no totals were guessed."
                      );
                    } finally {
                      await task.destroy();
                    }
                  } catch (error) {
                    setNotice(
                      error instanceof Error
                        ? error.message
                        : "Unable to read timetable. Manual entry remains available."
                    );
                  } finally {
                    setReading(false);
                    e.target.value = "";
                  }
                }}
              />
            </label>
            {reading && <p role="status">Reading timetable…</p>}
            <label>
              Reviewed timetable text (optional)
              <textarea
                maxLength={30000}
                value={text}
                onChange={e => setText(e.target.value)}
              />
            </label>
          </details>
          <form
            key={course + JSON.stringify(editing)}
            onSubmit={e => {
              e.preventDefault();
              setNotice("");
              const f = new FormData(e.currentTarget);
              const parsed = attendancePlanInput.safeParse({
                throughWeek: Number(f.get("throughWeek")),
                courseCode: f.get("course"),
                date: f.get("date"),
                unit: f.get("unit"),
                ...(unit === "classes" && !manual
                  ? {
                      teachingWeeks: Number(weeks),
                      classesPerWeek: Number(weekly),
                    }
                  : {}),
                total: Number(f.get("total")),
                held: Number(f.get("held")),
                attended: Number(f.get("attended")),
                confirmed: f.get("confirmed") === "on",
                timetableName: filename,
                timetableText: text,
              });
              if (!parsed.success) {
                setNotice(parsed.error.issues[0].message);
                return;
              }
              if (practice) {
                setExamples(old => [
                  parsed.data,
                  ...old.filter(p => p.courseCode !== parsed.data.courseCode),
                ]);
                setNotice("Practice calculation updated below.");
                setActivePlan(parsed.data.courseCode);
                setEditorOpen(false);
                return;
              }
              save.mutate(parsed.data);
            }}
          >
            <section className="ap-step">
              <h3>
                <b>1</b> Choose your course
              </h3>
              <div className="ap-fields">
                <label>
                  Current course
                  <select
                    name="course"
                    required
                    value={course}
                    onChange={e => {
                      setCourse(e.target.value);
                      setEditing(null);
                      setFilename("");
                      setText("");
                    }}
                  >
                    {courses.map(c => (
                      <option key={c.courseCode} value={c.courseCode}>
                        {c.courseCode} ·{" "}
                        {c.courseName.replace(c.courseCode + " – ", "")}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Reporting date
                  <input
                    name="date"
                    type="date"
                    required
                    defaultValue={new Intl.DateTimeFormat("sv-SE", {
                      timeZone: "Asia/Kuala_Lumpur",
                    }).format(new Date())}
                  />
                </label>
              </div>
            </section>
            <section className="ap-step">
              <h3>
                <b>2</b> Set the semester schedule
              </h3>
              <label>
                Count attendance in
                <select
                  name="unit"
                  value={unit}
                  onChange={e => setUnit(e.target.value)}
                >
                  <option value="classes">Classes (same length)</option>
                  <option value="minutes">
                    Minutes (classes have different lengths)
                  </option>
                </select>
              </label>
              {unit === "classes" && (
                <>
                  <label>
                    <input
                      type="checkbox"
                      checked={manual}
                      onChange={e => setManual(e.target.checked)}
                    />{" "}
                    Use a custom semester total (for timetable changes)
                  </label>
                  {!manual && (
                    <div className="progress-inputs">
                      <label>
                        Teaching weeks in semester
                        <input
                          type="number"
                          min="1"
                          max="52"
                          step="1"
                          required
                          value={weeks}
                          onChange={e => setWeeks(e.target.value)}
                        />
                      </label>
                      <label>
                        Classes per week for this course
                        <input
                          type="number"
                          min="1"
                          max="50"
                          step="1"
                          required
                          value={weekly}
                          onChange={e =>
                            setScheduleCourses(old => ({
                              ...old,
                              [course]: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <p>
                        {calculated
                          ? `${weeks} weeks × ${weekly} classes = ${calculated} scheduled classes.`
                          : "Normally 14 teaching weeks. Enter this course’s weekly class count."}
                      </p>
                    </div>
                  )}
                </>
              )}
              <div className="ap-total">
                <label>
                  Total planned for the semester
                  <input
                    key={course + unit + String(manual)}
                    readOnly={unit === "classes" && !manual}
                    value={
                      unit === "classes" && !manual
                        ? (calculated ?? "")
                        : undefined
                    }
                    defaultValue={
                      unit === "classes" && !manual ? undefined : editing?.total
                    }
                    name="total"
                    type="number"
                    min={1}
                    max={100000}
                    required
                  />
                </label>
                <span>
                  {unit === "classes" && !manual
                    ? "Calculated from weeks × classes per week."
                    : "Use the confirmed total from your timetable."}
                </span>
              </div>
            </section>
            <section className="ap-step">
              <h3>
                <b>3</b> Enter your starting attendance
              </h3>
              <p>
                Enter the totals you already have. Weekly reports after this
                starting point will be added automatically.
              </p>
              <label>
                Last week included in these starting totals
                <input
                  name="throughWeek"
                  type="number"
                  min="0"
                  max="52"
                  defaultValue={editing?.throughWeek ?? 0}
                  required
                />
              </label>
              <small>
                Starting before classes begin? Use week 0 and enter 0 in both
                fields below.
              </small>
              <div className="progress-inputs">
                <label>
                  {unit === "classes"
                    ? "Classes already held"
                    : "Minutes already held"}
                  <input
                    key={course + "-held"}
                    defaultValue={editing?.held ?? ""}
                    name="held"
                    type="number"
                    min={0}
                    max={100000}
                    required
                  />
                </label>
                <label>
                  {unit === "classes"
                    ? "Classes you attended"
                    : "Minutes you attended"}
                  <input
                    key={course + "-attended"}
                    defaultValue={editing?.attended ?? ""}
                    name="attended"
                    type="number"
                    min={0}
                    max={100000}
                    required
                  />
                </label>
              </div>
            </section>
            <label className="ap-confirm">
              <input type="checkbox" name="confirmed" required /> I checked the
              schedule and starting attendance counts.
            </label>
            <button disabled={save.isPending || reading || !courses.length}>
              {save.isPending
                ? "Saving…"
                : practice
                  ? "Calculate recovery"
                  : "Save course plan"}
            </button>
          </form>
        </section>
      )}
      <p role="status">{notice}</p>
      {(query.error || save.error) && (
        <p role="alert">{query.error?.message ?? save.error?.message}</p>
      )}
      {!!planCourses.length && (
        <div className="ap-workspace">
          <nav className="ap-course-nav" aria-label="Saved course plans">
            <div className="ap-course-nav-heading">
              <NotebookTabs size={19} aria-hidden="true" />
              <strong>Your courses</strong>
              <span>{planCourses.length}</span>
            </div>
            {planCourses.map(course => {
              const row = rows?.find(
                row => row.data.courseCode === course.courseCode
              );
              return (
                <button
                  key={course.courseCode}
                  type="button"
                  aria-pressed={activePlanCode === course.courseCode}
                  onClick={() => setActivePlan(course.courseCode)}
                >
                  <span>
                    <small>{course.courseCode}</small>
                    <strong>
                      {course.courseName.replace(course.courseCode + " – ", "")}
                    </strong>
                    <em>
                      {query.isPending && !practice
                        ? "Loading plan…"
                        : !row
                          ? "Schedule needed"
                          : row.calculation.current == null
                            ? "Awaiting attendance"
                            : `${row.calculation.current.toFixed(1)}% attendance`}
                    </em>
                  </span>
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              );
            })}
          </nav>
          <div className="ap-plan-content" ref={planMotion}>
            {query.isPending && !practice && (
              <p role="status">Loading your course plan…</p>
            )}
            {(!query.isPending || practice) &&
              !query.error &&
              !rows?.some(row => row.data.courseCode === activePlanCode) && (
                <div className="ap-plan-empty">
                  <CalendarDays size={36} aria-hidden="true" />
                  <h3>A clear plan for your semester</h3>
                  <p>
                    {studentId
                      ? "No attendance plan has been saved for this course."
                      : "Set the teaching weeks and class schedule for this course. Your remaining classes and attendance target will appear here."}
                  </p>
                  {!studentId && (
                    <button
                      type="button"
                      onClick={() => {
                        setCourse(activePlanCode ?? "");
                        setEditing(null);
                        setEditorOpen(true);
                        requestAnimationFrame(() =>
                          editorRef.current?.scrollIntoView({
                            behavior: reducedMotion ? "instant" : "smooth",
                            block: "start",
                          })
                        );
                      }}
                    >
                      Set up {activePlanCode}
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            <div className="progress-grid ap-courses">
              {rows?.map(row => {
                const p = row.data,
                  c = row.calculation;
                return (
                  <article
                    key={row.id}
                    className="progress-insight"
                    hidden={activePlanCode !== p.courseCode}
                  >
                    <header className="ap-course-heading">
                      <div>
                        <span>{p.courseCode}</span>
                        <h3>
                          {courses
                            .find(course => course.courseCode === p.courseCode)
                            ?.courseName.replace(p.courseCode + " – ", "") ||
                            p.courseCode}
                        </h3>
                      </div>
                      <div className="ap-card-actions">
                        {!studentId && (
                          <button
                            type="button"
                            onClick={() => editPlan(row.baseline)}
                            aria-label={"Edit plan for " + p.courseCode}
                          >
                            Edit plan
                          </button>
                        )}
                        <small>
                          {row.sync?.throughWeek != null
                            ? "Through week " + row.sync.throughWeek
                            : "Saved " + p.date}
                        </small>
                      </div>
                    </header>
                    {row.sync?.legacy && (
                      <p className="ap-notice">
                        Set a starting week in the course plan to connect weekly
                        reports.
                      </p>
                    )}
                    {row.sync?.awaitingWeek != null && (
                      <p className="ap-notice">
                        Week {row.sync.awaitingWeek} is missing. These totals
                        stop at the last complete week.
                      </p>
                    )}
                    {p.teachingWeeks != null && (
                      <section
                        className="ap-semester-map"
                        aria-label="Semester teaching weeks"
                      >
                        <header>
                          <span>
                            <CalendarDays size={17} aria-hidden="true" />
                            Semester timeline
                          </span>
                          <small>
                            {p.teachingWeeks} teaching weeks
                            {p.classesPerWeek != null
                              ? ` · ${p.classesPerWeek} classes per week`
                              : ""}
                          </small>
                        </header>
                        <ol>
                          {Array.from(
                            { length: p.teachingWeeks },
                            (_, index) => {
                              const week = index + 1;
                              const confirmedThrough =
                                row.sync?.throughWeek ?? p.throughWeek;
                              return (
                                <li
                                  key={week}
                                  data-confirmed={
                                    confirmedThrough != null &&
                                    week <= confirmedThrough
                                  }
                                  data-missing={row.sync?.awaitingWeek === week}
                                  title={`Week ${week}${confirmedThrough != null && week <= confirmedThrough ? " · Counts included in confirmed totals" : row.sync?.awaitingWeek === week ? " · Report needed" : ""}`}
                                >
                                  W{week}
                                </li>
                              );
                            }
                          )}
                        </ol>
                        <p>
                          {(row.sync?.throughWeek ?? p.throughWeek) != null
                            ? `Attendance counts confirmed through week ${row.sync?.throughWeek ?? p.throughWeek}.`
                            : "Connect your starting week to track weekly reports."}{" "}
                          Shaded weeks indicate confirmed totals.
                        </p>
                      </section>
                    )}
                    <div className="ap-metrics">
                      <div>
                        <span>Attendance so far</span>
                        <strong>
                          {c.current === null
                            ? "—"
                            : c.current.toFixed(1) + "%"}
                        </strong>
                        <p>
                          {p.attended} attended out of {p.held} {p.unit} held
                        </p>
                      </div>
                      <div>
                        <span>Still to come</span>
                        <strong>
                          {c.remaining} <small>{p.unit}</small>
                        </strong>
                        <p>{p.total} planned for the whole semester</p>
                      </div>
                    </div>
                    <div className="ap-action" data-possible={c.possible}>
                      <span>TO FINISH WITH AT LEAST 80%</span>
                      <h4>
                        {!c.possible
                          ? "Discuss your options with your advisor"
                          : c.needed === 0
                            ? "Your recorded attendance already covers the target"
                            : `Attend ${c.needed} of the ${c.remaining} remaining ${p.unit}`}
                      </h4>
                      <p>
                        {!c.possible
                          ? `Attending everything left would finish at ${c.best.toFixed(1)}%. Check the timetable and any recognised absences with your advisor.`
                          : c.needed === 0
                            ? "Keep attending and continue your weekly reports."
                            : `You can miss up to ${Math.max(0, c.remaining - c.needed)} of the remaining ${p.unit} and still reach the semester target.`}
                      </p>
                    </div>
                    <details className="ap-math">
                      <summary>
                        Why is this different from my attendance so far?
                      </summary>
                      <p>
                        Your current percentage uses only the {p.held} {p.unit}{" "}
                        already held. The semester target includes all {p.total}{" "}
                        scheduled {p.unit}.
                      </p>
                      <p>
                        80% of {p.total} = {(p.total * 0.8).toFixed(1)}. You
                        need at least {c.target} attended {p.unit}, rounded up
                        to a whole {p.unit === "classes" ? "class" : "minute"}.
                        You have {p.attended}.{" "}
                        {c.needed > 0 ? (
                          <>
                            {c.target} − {p.attended} = {c.needed} more needed.
                          </>
                        ) : (
                          "Your recorded attendance already meets this total."
                        )}
                      </p>
                      <p>
                        If you attend every remaining{" "}
                        {p.unit === "classes" ? "class" : "minute"}, your final
                        attendance would be {c.best.toFixed(1)}%.
                      </p>
                    </details>
                    {!studentId && (
                      <RecoverySlider
                        key={[p.total, p.held, p.attended].join("-")}
                        {...p}
                      />
                    )}
                    <footer className="ap-source">
                      Student-entered counts · 80% planning guide · Confirm
                      official requirements with your school
                    </footer>
                    {p.timetableName && (
                      <details>
                        <summary>Reviewed timetable: {p.timetableName}</summary>
                        <p style={{ whiteSpace: "pre-wrap" }}>
                          {p.timetableText ||
                            "No extractable text; totals were entered manually."}
                        </p>
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {!planCourses.length && (
        <p>
          Add your current courses in Academics to start planning attendance.
        </p>
      )}
    </section>
  );
}
export function PlanAlerts({ onSelect }: { onSelect: (id: string) => void }) {
  const q = trpc.progress.planAlerts.useQuery(undefined, {
    refetchInterval: 10000,
  });
  return (
    <section className="progress-support">
      <h2>Attendance planning alerts</h2>
      <p>Current student-entered plans, separate from the simulation.</p>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.data?.length === 0 && <p>No current planning concerns.</p>}
      {q.data?.map(a => (
        <article key={a.studentId + a.courseCode} className="progress-history">
          <strong>
            {a.name} · {a.courseCode}
          </strong>
          <p>
            {a.possible
              ? "Attendance below 80%: arrange a check-in."
              : "Target cannot be reached under the entered schedule: review promptly."}{" "}
            Reported {a.date}.
          </p>
          <button onClick={() => onSelect(a.studentId)}>
            Review student plan
          </button>
        </article>
      ))}
    </section>
  );
}
