import DataTable from "@/components/DataTable";
import { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  CartesianGrid,
  Legend,
  Line,
  ComposedChart,
  Bar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CurrentSemester, PreviousResult } from "@shared/studentPortal";
import { grades } from "@shared/courses";

const attendanceReviewThreshold = 80;

export default function StudentInsights({
  courses,
  results,
  expectedSheets,
  missingSemesters,
}: {
  courses: CurrentSemester["courseAttendance"];
  results: [string, PreviousResult][];
  expectedSheets: number;
  missingSemesters?: readonly string[];
}) {
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false);
  const gradientId = useId().replace(/:/g, "");
  const reduceMotion = useReducedMotion();
  const ranked = courses.filter((c): c is typeof c & { attendancePercentage: number } => c.attendancePercentage !== null).sort(
    (a, b) => a.attendancePercentage - b.attendancePercentage
  );
  const below = ranked.filter(
    course => course.attendancePercentage < attendanceReviewThreshold
  );
  const average = ranked.length
    ? Math.round(
        ranked.reduce((sum, course) => sum + course.attendancePercentage, 0) /
          ranked.length
      )
    : null;
  const completed = new Set(results.map(([period]) => period.slice(10))).size;
  const trend = [...results].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).flatMap(([period, result]) => {
    const gpa = result.gpa ? Number(result.gpa) : null;
    const cgpa = result.cgpa ? Number(result.cgpa) : null;
    return gpa === null && cgpa === null
      ? []
      : [{ period, label: period.replace("Semester ", "S"), gpa, cgpa }];
  });
  const recordedGpas = trend.filter(row => row.gpa !== null);
  const lastGpa = recordedGpas.at(-1)?.gpa ?? null;
  const previousGpa = recordedGpas.at(-2)?.gpa ?? null;
  const change = lastGpa !== null && previousGpa !== null
    ? Math.round((lastGpa - previousGpa) * 100) / 100
    : null;
  const gradeCounts = new Map<string, number>();
  for (const [, result] of results) for (const course of result.courses) {
    const grade = course.grade.trim().toUpperCase();
    if (grade) gradeCounts.set(grade, (gradeCounts.get(grade) ?? 0) + 1);
  }
  const gradeOrder = [...grades, ...Array.from(gradeCounts.keys()).filter(grade => !(grades as readonly string[]).includes(grade)).sort()];
  const gradeTotal = [...gradeCounts.values()].reduce((sum, value) => sum + value, 0);

  return (
    <>
      <section className="student-panel student-action-panel" aria-labelledby="student-actions-heading">
        <div className="student-focus-heading">
          <div>
            <p className="student-focus-eyebrow">YOUR NEXT STEPS</p>
            <h2 id="student-actions-heading">What needs your attention</h2>
          </div>
          <span className="student-focus-note">For planning, not grading</span>
        </div>
        <div className="student-focus-grid">
          <article className="student-focus-card" data-attention={below.length > 0}>
            <span className="student-focus-label">Attendance</span>
            <strong>{!ranked.length ? "No courses reported" : below.length ? below.length + (below.length === 1 ? " course to review" : " courses to review") : "No courses flagged"}</strong>
            <p>{!ranked.length ? "Add attendance to see where you stand." : below.length ? "Start with " + below[0].courseName + " (" + below[0].attendancePercentage + "%)." : "All reported courses are at or above the review threshold."}</p>
            <a href="#attendance-heading">See attendance breakdown</a>
          </article>
          <article className="student-focus-card" data-attention={completed < expectedSheets}>
            <span className="student-focus-label">Result sheets</span>
            <strong>{expectedSheets > 0 ? Math.min(completed, expectedSheets) + " of " + expectedSheets + " added" : "No earlier sheets expected"}</strong>
            <p>{missingSemesters?.length
              ? "Still needed: " + missingSemesters.join(", ") + "."
              : completed < expectedSheets
                ? "Add previous results to complete your academic timeline."
                : expectedSheets
                  ? "Review the GPA and CGPA values available in your timeline."
                  : "Your first semester results will appear here after you add them."}</p>
            <a href={completed < expectedSheets ? "#previous-results" : "#performance-trend-heading"}>{completed < expectedSheets ? "Go to previous results" : "View academic progress"}</a>
          </article>
        </div>
      </section>
      <div className="student-panels">
        <section className="student-panel" aria-labelledby="attendance-heading">
          <h2 id="attendance-heading" tabIndex={-1}>Current course attendance</h2>
          <p>
            {average === null
              ? "Add course attendance to see your comparison."
              : "Average across reported courses: " + average + "%."}{" "}
            This dashboard uses {attendanceReviewThreshold}% as a review guide, not a university eligibility rule. Confirm any discrepancies with your advisor.
          </p>
          {ranked.length > 0 && (
            <label className="student-chart-filter">
              <input
                type="checkbox"
                checked={needsReviewOnly}
                onChange={event => setNeedsReviewOnly(event.target.checked)}
              />{" "}
              Show only courses below {attendanceReviewThreshold}%
            </label>
          )}
          {needsReviewOnly && !below.length && (
            <p role="status">No courses match this filter.</p>
          )}
          {(needsReviewOnly ? below : ranked).map(course => (
            <div className="student-attendance-row" key={course.courseCode}>
              <div>
                <span>{course.courseName}</span>
                <strong>{course.attendancePercentage}%</strong>
              </div>
              <div className="student-attendance-track" aria-hidden="true">
                <motion.span
                  className={
                    course.attendancePercentage < attendanceReviewThreshold
                      ? "student-attendance-low"
                      : undefined
                  }
                  initial={reduceMotion ? false : { width: 0 }}
                  animate={{ width: course.attendancePercentage + "%" }}
                />
                <i style={{ left: attendanceReviewThreshold + "%" }} />
              </div>
              {course.attendancePercentage < attendanceReviewThreshold && (
                <small>Below review threshold</small>
              )}
            </div>
          ))}
        </section>
        <section
          className="student-panel"
          aria-labelledby="performance-trend-heading"
        >
          <h2 id="performance-trend-heading" tabIndex={-1}>GPA and CGPA by semester</h2>
          <p>
            Based on the previous result sheets you reviewed and saved. Scale:
            0–4.
          </p>
          {results.length>recordedGpas.length&&<p>GPA missing for {results.filter(([,r])=>!r.gpa).map(([period])=>period).join(", ")}. Add published values in Records. Missing grades are excluded from comparisons.</p>}
          {!trend.length ? (
            <div className="student-empty">
              <p>Saved GPA or CGPA values will appear here.</p>
              {expectedSheets > 0 && (
                <a href="#previous-results">Add a result sheet</a>
              )}
            </div>
          ) : (
            <>
              {lastGpa !== null && (
                <p className="student-progress-summary">
                  <strong>{lastGpa.toFixed(2)} latest recorded GPA.</strong>{" "}
                  {change === null ? "Add another semester to see the change." : change === 0 ? "No change from the previous recorded GPA." : (change > 0 ? "Up " : "Down ") + Math.abs(change).toFixed(2) + " points from the previous recorded GPA."}
                </p>
              )}
              <div
                className="student-score-chart"
                role="img"
                aria-label="Semester bars for CGPA with a GPA comparison line. Exact values are available in the table below."
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={trend}>
                    <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={1} /><stop offset="100%" stopColor="#6366f1" stopOpacity={.65} /></linearGradient></defs>
                    <Bar name="CGPA" dataKey="cgpa" fill={`url(#${gradientId})`} radius={[7, 7, 0, 0]} maxBarSize={52} isAnimationActive={false} />
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      minTickGap={15}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis domain={[0, 4]} ticks={[0, 1, 2, 3, 4]} width={30} />
                    <Tooltip
                      labelFormatter={(_label, points) =>
                        points[0]?.payload?.period ?? _label
                      }
                    />
                    <Legend />
                    <Line
                      name="GPA"
                      dataKey="gpa"
                      stroke="#4f46e5"
                      strokeWidth={2}
                      isAnimationActive={false}
                    />

                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <details className="student-chart-table">
                <summary>View exact results</summary>
                <DataTable>
                  <thead>
                    <tr>
                      <th scope="col">Semester</th>
                      <th scope="col">GPA</th>
                      <th scope="col">CGPA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trend.map(row => (
                      <tr key={row.period}>
                        <th scope="row">{row.period}</th>
                        <td>{row.gpa?.toFixed(2) ?? "—"}</td>
                        <td>{row.cgpa?.toFixed(2) ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </details>
            </>
          )}
        </section>
      </div>
      <section className="student-panel student-grade-overview" aria-labelledby="grade-overview-heading">
        <div className="student-focus-heading"><div><p className="student-focus-eyebrow">ACADEMIC HISTORY</p><h2 id="grade-overview-heading">Grades across saved results</h2></div><span className="student-focus-note">{gradeTotal} course entries</span></div>
        <p>Explore the grades recorded on your saved result sheets. Repeated courses count once for each saved entry.</p>
        {gradeTotal ? <div className="student-grade-bars">{gradeOrder.map(grade => {
          const count = gradeCounts.get(grade) ?? 0;
          return <div className="student-grade-bar" key={grade}><strong>{grade}</strong><div className="student-grade-track" aria-hidden="true"><motion.span initial={reduceMotion ? false : { width: 0 }} animate={{ width: `${count / gradeTotal * 100}%` }} /></div><span>{count} <small>{count === 1 ? "course" : "courses"}</small></span></div>;
        })}</div> : <div className="student-empty"><p>Add and review previous semester results to see your grade distribution.</p>{expectedSheets > 0 && <a href="#previous-results">Add previous results</a>}</div>}
      </section>
    </>
  );
}
