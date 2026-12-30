import { useState } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  Legend,
  Tooltip,
  CartesianGrid,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import { useReducedMotion } from "framer-motion";
import type { CurrentSemester, PreviousResult } from "@shared/studentPortal";
export function StudentAnalytics({
  current,
  results,
}: {
  current: CurrentSemester | null;
  results: Record<string, PreviousResult>;
}) {
  const [view, setView] = useState("Grades");
  const reduced = useReducedMotion();
  const rows = Object.entries(results)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, v]) => ({
      period,
      term: period.replace(" Semester ", " · S"),
      GPA: v.gpa ? Number(v.gpa) : null,
      CGPA: v.cgpa ? Number(v.cgpa) : null,
      Courses: v.courses.length,
      Failed: v.courses.filter(x =>
        ["F", "F*", "FAIL"].includes(x.grade.toUpperCase())
      ).length,
      Attendance: v.attendance ?? null,
    }));
  const series =
    view === "Attendance"
      ? [
          ...rows,
          ...(current
            ? [
                {
                  term: current.semester + " · current",
                  Attendance: (() => {
                    const known = current.courseAttendance.flatMap(x =>
                      x.attendancePercentage == null
                        ? []
                        : [x.attendancePercentage]
                    );
                    return known.length
                      ? +(
                          known.reduce((a, b) => a + b, 0) / known.length
                        ).toFixed(1)
                      : null;
                  })(),
                },
              ]
            : []),
        ]
      : rows;
  const empty =
    view === "Grades"
      ? !rows.some(x => x.GPA != null || x.CGPA != null)
      : view === "Attendance"
        ? !series.some(x => x.Attendance != null)
        : !rows.length;
  return (
    <div className="ad">
      <section className="ad-box">
        <div className="ad-line">
          <h2>Semester comparison</h2>
          <select
            aria-label="Chart metric"
            value={view}
            onChange={e => setView(e.target.value)}
          >
            <option>Grades</option>
            <option>Course load</option>
            <option>Attendance</option>
          </select>
        </div>
        <p>
          {view === "Grades"
            ? "CGPA bars and semester GPA on a 4.00 scale."
            : view === "Attendance"
              ? "Previous sheet percentages and the current mean of recorded course percentages."
              : "Course attempts and recorded F grades on each saved sheet."}
        </p>
        {empty ? (
          <p>
            No values to compare yet. Add a reviewed sheet or update your
            attendance.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={255}>
            <ComposedChart
              data={series}
              margin={{ top: 16, right: 12, left: -20, bottom: 4 }}
            >
              <CartesianGrid vertical={false} stroke="#e4e9f0" />
              <XAxis dataKey="term" tick={{ fontSize: 11 }} />
              <YAxis
                domain={[
                  0,
                  view === "Grades" ? 4 : view === "Attendance" ? 100 : "auto",
                ]}
                tick={{ fontSize: 12 }}
              />
              <Tooltip />
              <Legend />
              <Bar
                dataKey={
                  view === "Grades"
                    ? "CGPA"
                    : view === "Attendance"
                      ? "Attendance"
                      : "Courses"
                }
                fill="#6054c9"
                radius={[7, 7, 0, 0]}
                maxBarSize={64}
                isAnimationActive={!reduced}
              />
              {view !== "Attendance" && (
                <Line
                  dataKey={view === "Grades" ? "GPA" : "Failed"}
                  stroke="#087a70"
                  strokeWidth={3}
                  dot={{ r: 5 }}
                  isAnimationActive={!reduced}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
        <details>
          <summary>View exact semester values</summary>
          {rows.map(r => (
            <p key={r.period}>
              {r.period} · GPA {r.GPA ?? "—"} · CGPA {r.CGPA ?? "—"} ·{" "}
              {r.Courses} courses · {r.Failed} F grades · Attendance{" "}
              {r.Attendance == null ? "—" : r.Attendance + "%"}
            </p>
          ))}
        </details>
      </section>
    </div>
  );
}
