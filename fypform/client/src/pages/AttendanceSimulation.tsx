import { ForecastExplanation } from "./ForecastExplanation";
import { ArrowRight } from "lucide-react";
import "./study-pulse.css";
import DataTable from "@/components/DataTable";
import { useMutation, useQuery } from "@tanstack/react-query";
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
export function warning(c: { streak: number; forecastStreak: number }) {
  return [
    c.streak >= 2 ? c.streak + " weeks of attendance below 80%" : "",
    c.forecastStreak >= 2
      ? c.forecastStreak + " consecutive forecasts below 80%"
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function AttendanceSimulation({
  client,
  accountId,
  studentId,
}: {
  client?: ReturnType<typeof trpc.createClient>;
  accountId?: string;
  studentId?: string;
}) {
  const utils = trpc.useUtils();
  const api = client ?? utils.client;
  const query = useQuery({
    queryKey: ["attendance-simulation", studentId ?? accountId],
    queryFn: () =>
      studentId
        ? api.progress.simulationAssigned.query(studentId)
        : api.progress.simulationMine.query(),
    refetchInterval: 10000,
  });
  const advance = useMutation({
    mutationFn: () =>
      api.progress.advanceSimulation.mutate({ expectedWeek: query.data!.week }),
    onSuccess: () => {
      void query.refetch();
    },
  });
  const data = query.data;
  return (
    <section
      className="progress-support student-panel"
      aria-label="Weekly attendance simulation"
    >
      <div className="pulse-head">
        <small>SIMULATION · 12 WEEKS</small>
        <h2>Weekly attendance lab</h2>
        <p>
          Explore fictional courses without changing your records. Two
          consecutive weeks below 80% in attendance or projected final
          attendance trigger a meeting alert.
        </p>
        <progress
          aria-label="Simulation progress"
          max={12}
          value={data?.week ?? 0}
        />
      </div>
      {query.error && (
        <p role="alert">
          {query.error.message}
          <button onClick={() => void query.refetch()}>Retry</button>
        </p>
      )}
      {!data && !query.error && <p role="status">Loading simulation…</p>}
      {data && (
        <>
          <p>
            <strong>
              Week {data.week} of {data.totalWeeks}
            </strong>
          </p>
          {!studentId && (
            <button
              disabled={advance.isPending || data.week >= 12}
              onClick={() => advance.mutate()}
            >
              {advance.isPending
                ? "Updating…"
                : data.week >= 12
                  ? "Simulation complete"
                  : "Advance one week"}
            </button>
          )}
          {advance.error && <p role="alert">{advance.error.message}</p>}
          <div className="pulse-grid">
            {data.courses.map(c => (
              <article className="progress-insight" key={c.code}>
                <h3>{c.name}</h3>
                {warning(c) && (
                  <p className="pulse-alert" role="alert">
                    <strong>
                      {studentId ? "Arrange a check-in" : "Meet your advisor"}
                    </strong>{" "}
                    · {warning(c)}
                  </p>
                )}
                <p>
                  Cumulative attendance:{" "}
                  {c.cumulative === null
                    ? "Not available"
                    : c.cumulative.toFixed(1) + "%"}
                </p>
                <div style={{ height: 180, width: "100%" }}>
                  <ResponsiveContainer>
                    <LineChart
                      data={c.weeks.map(w => ({
                        week: w.week,
                        attendance:
                          w.attended === null
                            ? null
                            : (w.attended / w.scheduled) * 100,
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="week" />
                      <YAxis domain={[0, 100]} unit="%" />
                      <Tooltip />
                      <ReferenceLine
                        y={80}
                        label="80%"
                        stroke="#ac4e32"
                        strokeDasharray="4 4"
                      />
                      <Line
                        dataKey="attendance"
                        stroke="#176b63"
                        strokeWidth={3}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p>
                  Projected final attendance:{" "}
                  <strong>
                    {c.projection === null
                      ? "Not available"
                      : c.projection.toFixed(1) + "%"}
                  </strong>
                </p>
                <small>
                  Scenario calculation assuming the recent three-week rate
                  continues; not a trained ML prediction.
                </small>
                <p>
                  If all remaining hours are attended:{" "}
                  {c.bestCase === null
                    ? "Not available"
                    : c.bestCase.toFixed(1) + "%"}
                </p>
                <details>
                  <summary>View weekly hours</summary>
                  <DataTable>
                    <thead>
                      <tr>
                        <th>Week</th>
                        <th>Attended</th>
                        <th>Scheduled</th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.weeks.map(w => (
                        <tr key={w.week}>
                          <td>{w.week}</td>
                          <td>{w.attended ?? "Missing"}</td>
                          <td>{w.scheduled}</td>
                        </tr>
                      ))}
                    </tbody>
                  </DataTable>
                </details>
              </article>
            ))}
          </div>
          <aside className="pulse-ai">
            <small>FORECAST GUIDE</small>
            <h3>AI explanation</h3>
            {data.week === 0 ? (
              <p>Advance a week to explore the forecast.</p>
            ) : (
              <>
                <p>
                  We project the remaining hours using the last three available
                  weeks.{" "}
                  {data.courses
                    .filter(c => Number(c.projection) < 80)
                    .map(c => c.code)
                    .join(", ") || "No course"}{" "}
                  currently falls below the 80% target. Compare the best case
                  above to see where attending every class could close the gap.
                </p>
                {data.courses
                  .filter(c => warning(c))
                  .map(c => (
                    <p key={c.code}>
                      {c.code} · {warning(c)}.{" "}
                      {Number(c.bestCase) < 80
                        ? "Even perfect attendance cannot reach 80%. Discuss options with your advisor."
                        : "Attend the remaining sessions and arrange a check-in."}
                    </p>
                  ))}
                {!studentId && (
                  <ForecastExplanation
                    key={data.week}
                    simulation
                    week={data.week}
                    figures={data.courses.map(
                      c =>
                        c.code +
                        " projected " +
                        c.projection?.toFixed(1) +
                        "%, best case " +
                        c.bestCase?.toFixed(1) +
                        "%. " +
                        warning(c)
                    )}
                  />
                )}
                {studentId && (
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent("explain-lab", {
                          detail:
                            "Explain this simulated week " +
                            data.week +
                            ": " +
                            data.courses
                              .map(
                                c =>
                                  c.code +
                                  " projected " +
                                  c.projection?.toFixed(1) +
                                  "% " +
                                  warning(c)
                              )
                              .join(", "),
                        })
                      )
                    }
                  >
                    Discuss with advisor assistant
                  </button>
                )}
              </>
            )}
          </aside>
        </>
      )}
    </section>
  );
}
export function SimulationAlerts({
  onSelect,
}: {
  onSelect: (id: string) => void;
}) {
  const weekly = trpc.progress.weeklyAlerts.useQuery(undefined, {
    refetchInterval: 10000,
  });
  const query = trpc.progress.simulationAlerts.useQuery(undefined, {
    refetchInterval: 10000,
  });
  return (
    <section className="progress-support">
      <h2>Attendance notifications</h2>
      {weekly.isError || query.isError ? (
        <p role="alert">
          Some alerts could not load.{" "}
          <button
            onClick={() => {
              void weekly.refetch();
              void query.refetch();
            }}
          >
            Retry
          </button>
        </p>
      ) : weekly.isLoading || query.isLoading ? (
        <p>Checking weekly reports…</p>
      ) : !weekly.data?.length && !query.data?.length ? (
        <p>No active two-week alerts.</p>
      ) : null}
      {weekly.data?.map(a => (
        <article className="pulse-alert" key={a.studentId + a.code}>
          <strong>
            {a.name} · {a.code} · Week {a.week}
          </strong>
          <p>{warning(a)}. Arrange a check-in.</p>
          <button onClick={() => onSelect(a.studentId)}>Review student</button>
        </article>
      ))}
      {query.data?.map(a => (
        <article className="progress-history" key={a.studentId + a.code}>
          <strong>
            {a.name} · {a.code}
          </strong>
          <p>
            Simulation · {warning(a)} through Week {a.week}. Arrange an advising
            check-in.
          </p>
          <button onClick={() => onSelect(a.studentId)}>Review student</button>
        </article>
      ))}
    </section>
  );
}

export function AttendanceNotice({
  accountId,
  client,
  revision,
  open,
}: {
  accountId: string;
  client: ReturnType<typeof trpc.createClient>;
  revision: string;
  open: () => void;
}) {
  const reports = useQuery({
    queryKey: ["manual-progress", accountId, revision],
    queryFn: () => client.progress.mine.query(),
    refetchInterval: 30000,
  });
  const real =
    reports.data?.weekly[0]?.courses.filter(c => warning(c)).map(c => c.code) ??
    [];
  if (!real.length) return null;
  return (
    <aside className="progress-support" role="status">
      <div className="pulse-alert">
        {real.length > 0 && (
          <p>
            <strong>Advisor check-in recommended · {real.join(", ")}</strong> —
            attendance or forecasts below 80% for at least two weeks.
          </p>
        )}
        <button type="button" onClick={open}>
          Review attendance and support <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
