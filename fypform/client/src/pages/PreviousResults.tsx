import "./result-review.css";
import DataTable from "@/components/DataTable";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, Check, ChevronDown, FileUp } from "lucide-react";
import {
  grades,
  matchesPrintedSemester,
  semesterLabel,
  semesterList,
  studyYears,
  studyYearForSemester,
} from "@shared/courses";
import {
  cleanResultName,
  extractResult,
  resultFields,
  type ExtractedResult,
} from "@/lib/resultPdf";
import { reviewedResultSchema } from "@shared/studentPortal";

type Result = ExtractedResult;
const storageKey = "fyp-previous-results-v1";
const performanceFields = [
  ["gpa", "Semester GPA"],
  ["cgpa", "Cumulative GPA"],
  ["registeredUnits", "Registered units"],
  ["countedCredits", "Counted credits"],
  ["cumulativeCredits", "Cumulative credits earned"],
] as const;

function CourseCreditChart({ courses }: { courses: Result["courses"] }) {
  const entries = courses.flatMap(course => {
    const credits = Number(course.credits);
    return Number.isFinite(credits) && credits > 0
      ? [{ code: course.code, name: course.name, credits }]
      : [];
  });
  const total = entries.reduce((sum, entry) => sum + entry.credits, 0);
  if (!total) return null;

  return (
    <section className="student-result-credit-chart">
      <h3>Credits by course</h3>
      <p>Share of credits across courses with recorded credit values.</p>
      <ul>
        {entries.map(({ code, name, credits }, index) => (
          <li key={index}>
            <div><span><strong>{code}</strong> {name}</span><span>{credits} {credits === 1 ? "credit" : "credits"}</span></div>
            <div className="student-result-track" aria-hidden="true">
              <span style={{ width: `${credits / total * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SavedResult({ period, result, expanded }: {
  period: string;
  result: Result;
  expanded: boolean;
}) {
  const hasRemarks = result.courses.some(course => course.remarks);

  return (
    <details className="student-result-card" open={expanded}>
      <summary className="student-result-heading">
        <BookOpen size={20} aria-hidden="true" />
        <strong>{period}</strong>
        <span className="student-result-status"><Check size={14} aria-hidden="true" /> Saved</span>
        <ChevronDown className="student-result-chevron" size={18} aria-hidden="true" />
      </summary>
      <div className="student-result-body">
        <dl className="student-result-metrics">
          {performanceFields.map(([field, label]) => {
            const value = result[field];
            const score = value?.trim() ? Number(value) : NaN;
            const showMeter = (field === "gpa" || field === "cgpa") && score >= 0 && score <= 4;
            return (
              <div key={field}>
                <dt>{label}</dt>
                <dd>
                  {value || "—"}
                  {showMeter && (
                    <>
                      <span className="student-result-scale"> / 4.00</span>
                      <div className="student-result-track" aria-hidden="true">
                        <span style={{ width: `${score / 4 * 100}%` }} />
                      </div>
                    </>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        <CourseCreditChart courses={result.courses} />
        <h3>Result sheet details</h3>
        <dl className="student-result-details">
          {resultFields.map(([field, label]) => {
            if (performanceFields.some(([metric]) => field === metric)) return null;
            const value = field === "studentName" ? cleanResultName(result[field]) : result[field];
            return value && <div key={field}><dt>{label}</dt><dd>{value}</dd></div>;
          })}
        </dl>
        <h3>Course results <span>({result.courses.length})</span></h3>
        {result.courses.length ? (
          <div className="student-result-table" role="region" aria-label={`${period} course results`} tabIndex={0}>
            <DataTable aria-label={`${period} course results`}>
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Course</th>
                  <th scope="col">Grade</th>
                  <th scope="col">Credits</th>
                  {hasRemarks && <th scope="col">Remarks</th>}
                </tr>
              </thead>
              <tbody>
                {result.courses.map((course, index) => (
                  <tr key={index}>
                    <th scope="row">{course.code}</th>
                    <td>{course.name}</td>
                    <td><span className="student-result-grade">{course.grade || "—"}</span></td>
                    <td>{course.credits ?? "—"}</td>
                    {hasRemarks && <td>{course.remarks || "—"}</td>}
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        ) : <p>No courses saved for this semester.</p>}
      </div>
    </details>
  );
}

export default function PreviousResults({
  year,
  semester,
  accountId,
  remote,
}: {
  year: string;
  semester?: string;
  accountId?: string;
  remote?: {
    records: Record<string, Result>;
    save: (
      year: string,
      semester: (typeof semesterList)[number],
      result: Result,
      confirmedPeriod: string,
      replace: boolean
    ) => Promise<void>;
  };
}) {
  const resultKey = accountId ? storageKey + ":" + accountId : storageKey;
  const earlier = semester
    ? semesterList.slice(
        0,
        Math.max(
          0,
          semesterList.findIndex(value => value === semester)
        )
      )
    : semesterList;
  const [selected, setSelected] = useState<string>(earlier[0] ?? "");
  const [studyYear, setStudyYear] = useState<number>(1);
  const [saved, setSaved] = useState<Record<string, Result>>(() => {
    if (remote) return remote.records;
    try {
      const storage = accountId ? sessionStorage : localStorage;
      return JSON.parse(storage.getItem(resultKey) ?? "{}") ?? {};
    } catch {
      return {};
    }
  });
  const [draft, setDraft] = useState<Result | null>(null);
  const [editingPeriod, setEditingPeriod] = useState<string>();
  const [confirmedReview, setConfirmedReview] = useState<{ draft: Result; period: string }>();
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState("");
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const isReviewing = !!draft;
  const reading = useRef(false);
  const [dropTarget, setDropTarget] = useState<string>();
  const [scanWarning, setScanWarning] = useState("");
  const draftAtLastScan = useRef<Result | null>(null);
  useEffect(() => {
    if (isReviewing) reviewHeading.current?.focus();
  }, [isReviewing]);
  const availableYears = studyYears.filter(year =>
    earlier.some(value => studyYearForSemester(value) === year)
  );
  const visibleSemesters = earlier.filter(
    value => studyYearForSemester(value) === studyYear
  );
  const resultYear = draft?.academicSession?.trim() || year;
  const targetPeriod = resultYear + " " + selected;
  const replacing = !!saved[targetPeriod];
  const periodConfirmed = confirmedReview?.draft === draft && confirmedReview?.period === targetPeriod;
  const matchingSlots = draft
    ? earlier.filter(value => matchesPrintedSemester(value, draft.semester))
    : earlier;
  const savedPeriods = Object.entries(saved)
    .filter(([period]) =>
      earlier.some(semester => period.endsWith(" " + semester))
    )
    .sort(([left], [right]) => right.localeCompare(left));

  async function readPdf(file: File, forceOcr = false) {
    if (reading.current || saving) return;
    setError("");
    setMessage("");
    setScanWarning("");
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      setError("Choose a PDF result sheet.");
      return;
    }
    if (!file.size) {
      setError("This PDF is empty. Choose another file.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Choose a PDF under 8 MB.");
      return;
    }
    setLastFile(file);
    reading.current = true;
    setBusy(true);
    setProgress("Reading result sheet…");
    try {
      const { usedOcr, unscannedPages, ...result } = await extractResult(
        file,
        forceOcr,
        setProgress
      );
      const next = {
        ...result,
        courses: result.courses.length
          ? result.courses
          : [{ code: "", name: "", grade: "" }],
      };
      if (!forceOcr || result.courses.length) {
        draftAtLastScan.current = next;
        setDraft(current => forceOcr && current !== draft ? current : next);
      }
      if (unscannedPages.length) {
        setScanWarning("OCR could not finish on pages " + unscannedPages.join(", ") + ". Compare the review with your PDF and add any missing details.");
      }
      setMessage(
        result.courses.length
          ? (usedOcr ? "Scan complete. " : "PDF read. ") +
              result.courses.length +
              " course rows found. Review the fields below."
          : forceOcr
            ? "The rescan found no courses. Your current review is still available."
            : "No course rows were recognized. Enter the results manually below."
      );
    } catch {
      setError(
        "Unable to read this PDF. Try an unlocked result sheet of up to 20 pages, or enter the details manually."
      );
      setDraft(
        current =>
          current ?? { courses: [{ code: "", name: "", grade: "" }], cgpa: "" }
      );
    } finally {
      reading.current = false;
      setBusy(false);
    }
  }

  async function save() {
    if (!draft?.courses.length || saving) return;
    if (!periodConfirmed) {
      setError("Confirm the academic session and semester before saving.");
      return;
    }
    const target = semesterList.find(value => value === selected);
    if (!target || !matchesPrintedSemester(target, draft.semester)) {
      setError(
        matchingSlots.length
          ? "Select the matching upload destination below or correct the semester if OCR misread it."
          : "This sheet does not match an earlier semester. Check the semester printed on the PDF and your current semester on the dashboard."
      );
      return;
    }
    if (
      !/^20\d{2}\/20\d{2}$/.test(resultYear) ||
      Number(resultYear.slice(5)) !== Number(resultYear.slice(0, 4)) + 1
    ) {
      setError(
        "Enter the academic session printed on the sheet as consecutive years, such as 2024/2025."
      );
      return;
    }
    const codes = draft.courses.map(course => course.code.trim().toUpperCase());
    if (
      codes.some(code => !code) ||
      new Set(codes).size !== codes.length ||
      draft.courses.some(course => !course.name.trim() || !course.grade.trim())
    ) {
      setError("Check that each course has a unique code, name, and grade.");
      return;
    }
    const checked = reviewedResultSchema.safeParse({
      ...draft,
      academicSession: resultYear,
    });
    if (!checked.success) {
      const issue = checked.error.issues[0];
      const [section, index, field] = issue.path;
      const label =
        section === "courses" && typeof index === "number"
          ? "Course " + (index + 1) + " " + String(field ?? "")
          : (resultFields.find(([name]) => name === section)?.[1] ??
            "Result sheet");
      setError(label + ": " + issue.message);
      return;
    }
    const result = checked.data;
    const next = { ...saved, [resultYear + " " + selected]: result };
    setSaving(true);
    try {
      if (remote) {
        await remote.save(resultYear, target, result, targetPeriod, replacing);
      } else {
        const storage = accountId ? sessionStorage : localStorage;
        storage.setItem(resultKey, JSON.stringify(next));
      }
      setSaved(next);
      setDraft(null);
      setEditingPeriod(undefined);
      setLastFile(null);
      setError("");
      setMessage(selected + " results saved for " + resultYear + ".");
    } catch (error) {
      setError(
        remote && error instanceof Error
          ? error.message
          : "Browser storage is unavailable. Your edits are still here."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="student-panel student-history"
      id="previous-results"
      tabIndex={-1}
    >
      <h2>Import a result sheet</h2>
      {!earlier.length ? (
        <p>There are no earlier semesters for Semester 1.</p>
      ) : (
        <>
          <p>
            Upload a separate result sheet for each semester below. Review the
            extracted courses and CGPA before saving.
          </p>
          <label className="aiu-results-year">
            Year of study for result sheet
            <select
              value={studyYear}
              disabled={busy || saving || !!draft}
              onChange={event => setStudyYear(Number(event.target.value))}
            >
              {availableYears.map(year => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
            </select>
          </label>
          {draft && (
            <p role="status">
              Save or cancel this review before uploading another sheet.
            </p>
          )}
          <div className="student-results-controls">
            {visibleSemesters.map(value => {
              const existingPeriod = saved[year + " " + value]
                ? year + " " + value
                : savedPeriods.find(([period]) =>
                    period.endsWith(" " + value)
                  )?.[0];
              const existing = existingPeriod
                ? saved[existingPeriod]
                : undefined;
              return (
                <motion.div className="student-result-slot" key={value}
                  initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}>
                  <label
                    className="student-result-drop"
                    data-dragging={dropTarget === value}
                    onDragOver={event => {
                      event.preventDefault();
                      if (!busy && !saving && !draft) setDropTarget(value);
                    }}
                    onDragLeave={() => setDropTarget(undefined)}
                    onDrop={event => {
                      event.preventDefault();
                      setDropTarget(undefined);
                      if (busy || saving || draft) return;
                      const files = event.dataTransfer.files;
                      if (files.length !== 1) {
                        setError("Drop one PDF per semester.");
                        return;
                      }
                      setSelected(value);
                      void readPdf(files[0]);
                    }}
                  >
                    <span>
                      <FileUp size={17} aria-hidden="true" /> {value} result sheet
                    </span>
                    <small>{semesterLabel(value)}</small>
                    <small>Drop a PDF here or choose a file · Up to 8 MB</small>
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      disabled={busy || saving || !!draft}
                      onChange={event => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        setSelected(value);
                        void readPdf(file);
                      }}
                    />
                  </label>
                  <small>
                    {existingPeriod
                      ? "Results saved for " + existingPeriod.slice(0, 9)
                      : "Awaiting result sheet"}
                  </small>
                  {!existing && (
                    <button
                      type="button"
                      disabled={busy || saving || !!draft}
                      onClick={() => {
                        setSelected(value);
                        setLastFile(null);
                        setMessage("");
                        setError("");
                        setDraft({ courses: [{ code: "", name: "", grade: "" }], cgpa: "" });
                      }}
                    >
                      Enter {value} results manually
                    </button>
                  )}
                  {existing && (
                    <button
                      type="button"
                      disabled={busy || saving || !!draft}
                      onClick={() => {
                        setSelected(value);
                        setLastFile(null);
                        setMessage("");
                        setError("");
                        setDraft({
                          ...existing,
                          academicSession: existingPeriod?.slice(0, 9),
                        });
                        setEditingPeriod(existingPeriod);
                      }}
                    >
                      Edit {value} results
                    </button>
                  )}
                </motion.div>
              );
            })}
          </div>
          {lastFile && <p className="student-upload-feedback"><strong>{selected}</strong> · {lastFile.name}</p>}
          {busy && <p className="student-upload-feedback" role="status">{progress}</p>}
          {lastFile && !busy && !saving && (!draft || draft === draftAtLastScan.current) && (
            <button type="button" onClick={() => void readPdf(lastFile, true)}>
              Rescan with OCR
            </button>
          )}
          {message && <p className="student-upload-feedback" role="status">{message}</p>}
          {scanWarning && (draft || busy) && <p role="status">{scanWarning}</p>}
          {error && !draft && <p role="alert">{error}</p>}
          {draft && (
            <motion.form
              className="student-results-form"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              noValidate
              onSubmit={event => {
                event.preventDefault();
                save();
              }}
            >
              <header className="result-review-header"><div><span>REVIEW BEFORE SAVING</span><h3 ref={reviewHeading} tabIndex={-1}>Review {selected} results</h3><p>Check the period, then compare each course with your original result sheet.</p></div><span className="result-review-badge">{editingPeriod?"Editing saved record":"Unsaved review"}</span></header>
              <div className="result-review-summary" aria-live="polite"><div><small>Course entries</small><strong>{draft.courses.length}</strong></div><div><small>Recorded credits</small><strong>{draft.courses.reduce((total,c)=>total+(Number(c.credits)||0),0)}</strong></div><div><small>Grades entered</small><strong>{draft.courses.filter(c=>grades.includes(c.grade as typeof grades[number])).length} / {draft.courses.length}</strong></div></div>
              <label className="aiu-results-year">
                Save this sheet to
                <select
                  value={selected}
                  disabled={busy || saving || !!editingPeriod}
                  onChange={event => {
                    setSelected(event.target.value);
                    setError("");
                  }}
                >
                  {earlier.map(value => (
                    <option key={value} value={value}>
                      {semesterLabel(value)}
                    </option>
                  ))}
                </select>
              </label>
              {draft.semester &&
                !matchingSlots.some(value => value === selected) && (
                  <p role="status">
                    {matchingSlots.length
                      ? "The PDF shows semester " +
                        draft.semester +
                        ". Choose the matching slot before saving."
                      : "The PDF shows semester " +
                        draft.semester +
                        ", which does not match an earlier semester for your current selection."}
                  </p>
                )}
              <p>
                Use the values printed on your sheet. GPA and CGPA use a 0–4 scale. Missing or uncertain values should be checked before saving; model estimates need complete, supported records.
              </p>
              <div className="student-results-controls">
                <label>
                  Semester GPA
                  <input
                    type="number"
                    min="0"
                    max="4"
                    step="0.01"
                    placeholder="e.g. 3.20"
                    required
                    value={draft.gpa ?? ""}
                    onChange={event =>
                      setDraft({ ...draft, gpa: event.target.value })
                    }
                  />
                </label>
                <label>
                  Cumulative GPA (CGPA)
                  <input
                    type="number"
                    min="0"
                    max="4"
                    step="0.01"
                    placeholder="e.g. 3.10"
                    required
                    value={draft.cgpa ?? ""}
                    onChange={event =>
                      setDraft({ ...draft, cgpa: event.target.value })
                    }
                  />
                </label>
              </div>
              {draft.courses.map((course, index) => (
                <fieldset className="result-review-course" key={index}>
                  <legend>Course {index + 1}{course.code ? " · "+course.code : " · New entry"}</legend>
                  {(
                    [
                      ["code", "Course code"],
                      ["name", "Course name"],
                      ["grade", "Grade"],
                      ["credits", "Credits"],
                    ] as const
                  ).map(([field, label]) => (
                    <label key={field}>
                      {label}
                      {field === "grade" ? <select required value={course.grade??""} onChange={event=>setDraft({...draft,courses:draft.courses.map((row,position)=>position===index?{...row,grade:event.target.value}:row)})}>
                        <option value="">Choose grade</option>
                        {course.grade&&!grades.includes(course.grade as typeof grades[number])&&<option value={course.grade}>{course.grade} · Check extracted grade</option>}
                        {grades.map(grade=><option key={grade} value={grade}>{grade}</option>)}
                      </select> : <input required type={field === "credits"?"number":"text"} min={field==="credits"?0:undefined} max={field==="credits"?30:undefined} step={field==="credits"?"0.5":undefined} placeholder={field==="code"?"e.g. CFG100":field==="name"?"Course title":"e.g. 3"} maxLength={field === "name" ? 150 : 18} value={course[field]??""} onChange={event=>setDraft({...draft,courses:draft.courses.map((row,position)=>position===index?{...row,[field]:field==="code"?event.target.value.toUpperCase():event.target.value}:row)})}/> }
                    </label>
                  ))}
                  <button
                    type="button"
                    aria-label={"Remove course "+(index+1)}
                    disabled={draft.courses.length === 1}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        courses: draft.courses.filter(
                          (_, position) => position !== index
                        ),
                      })
                    }
                  >
                    Remove
                  </button>
                </fieldset>
              ))}
              <div className="student-results-controls result-review-actions">
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      courses: [
                        ...draft.courses,
                        { code: "", name: "", grade: "" },
                      ],
                    })
                  }
                >
                  Add course
                </button>
                {error && <p role="alert">{error}</p>}
                <label>
                  <span>
                    <input type="checkbox" checked={periodConfirmed}
                      onChange={event => setConfirmedReview(event.target.checked ? { draft, period: targetPeriod } : undefined)}
                    />{" "}
                    {replacing ? "Replace the saved result for " : "Confirm result belongs to "}
                    {resultYear} · {semesterLabel(semesterList.find(value => value === selected) ?? semesterList[0])}
                  </span>
                </label>
                <button
                  className="student-results-save"
                  disabled={saving || busy || !periodConfirmed}
                >
                  {saving ? "Saving…" : replacing ? "Replace saved result" : "Save results"}
                </button>
                <button
                  type="button"
                  disabled={saving || busy}
                  onClick={() => {
                    setDraft(null);
                    setEditingPeriod(undefined);
                    setLastFile(null);
                    setMessage("");
                    setError("");
                  }}
                >
                  Cancel review
                </button>
              </div>
            </motion.form>
          )}
          {savedPeriods.map(([period, result], index) =>
            result && <SavedResult key={period} period={period} result={result} expanded={index === 0} />
          )}
        </>
      )}
    </section>
  );
}
