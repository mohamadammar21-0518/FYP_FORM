import { ProgressDesk } from "./ProgressDesk";
import { useSyncExternalStore } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { cfgsAdvisors, cfgsStudent } from "@shared/cfgs";
import { trpc } from "@/lib/trpc";

type DemoData = Awaited<
  ReturnType<
    ReturnType<typeof trpc.createClient>["progress"]["cfgsReplay"]["query"]
  >
>;

export function DemoProgress({
  data,
  number,
  detailed = false,
  client,
}: {
  data: DemoData;
  number: number;
  detailed?: boolean;
  client:ReturnType<typeof trpc.createClient>;
}) {
  const p = data.prediction;
  return (
    <ProgressDesk client={client} results={data.results}
      current={data.current}
      history={data.history}
      runs={data.runs ?? []}
      demo={number}
      ai={data.aiAvailable}
      baseline={
        <>
          <div className="pd-baseline">
            <strong>
              {p?.probability == null
                ? "Unavailable"
                : (p.probability * 100).toFixed(1) + "%"}
            </strong>
            {p?.probability != null &&
              (p.review ? "Above research threshold" : "Below research threshold")}
          </div>
          <p className="task-model-hint">Chance of incomplete Semester 2 units · External estimate.</p>
          <details className="task-model-details"><summary>Prediction details</summary><p>{p?.message}</p>{p?.evidence.map(text=><p key={text}>{text}</p>)}<small>UCI model · Practice record · Not validated for AIU. Threshold 93.6%.</small></details>
        </>
      }
    />
  );
}

const key = "cfgs-demo-student";
function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener(key, refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener(key, refresh);
  };
}
export function useDemoSelection() {
  return useSyncExternalStore(subscribe, () => {
    const value = Number(localStorage.getItem(key));
    return Number.isInteger(value) && value >= 1 && value <= 80 ? value : 1;
  });
}
function choose(number: number) {
  localStorage.setItem(key, String(number));
  window.dispatchEvent(new Event(key));
}

export function AdvisorReplay() {
  const utils = trpc.useUtils();
  return <StudentReplay client={utils.client} advisor />;
}

import { signalInboxChange } from "./Consultations";
export function StudentReplay({
  client,
  advisor = false,
  pickerOnly = false,
  simulationOnly = false,
}: {
  client: ReturnType<typeof trpc.createClient>;
  advisor?: boolean;
  pickerOnly?: boolean;
  simulationOnly?: boolean;
}) {
  const number = useDemoSelection();
  const student = cfgsStudent(number);
  const first = Math.floor((number - 1) / 20) * 20 + 1;
  const view = useQuery({
    queryKey: ["cfgs-replay", number],
    queryFn: () => client.progress.cfgsReplay.query({ number }),
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
  });
  const update = useMutation({
    mutationFn: (week: number) =>
      client.progress.setReplayWeek.mutate({ number, week }),
    onSuccess: async () => {
      signalInboxChange();
      await view.refetch();
    },
  });
  const week = view.data?.week ?? 0;
  const course = view.data?.history[0]?.courses.find(
    row => row.code === "CFG200"
  );
  const active = course && (course.streak >= 2 || course.forecastStreak >= 2);
  const score = view.data?.score;
  return (
    <section className="progress-support cfgs-replay">
      {!pickerOnly && (
        <>
          <h2>Weekly simulation</h2>
          <p>
            Sample records only. Advancing a week updates this demo student’s
            reports and advisor alerts.
          </p>
        </>
      )}
      {!simulationOnly && (
        <div className="cfgs-pickers">
          <label>
            Advisor
            <select
              value={student.advisor.id}
              disabled={update.isPending}
              onChange={e => choose(e.target.selectedIndex * 20 + 1)}
            >
              {cfgsAdvisors.map(row => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Student
            <select
              value={number}
              disabled={update.isPending}
              onChange={e => choose(Number(e.target.value))}
            >
              {Array.from({ length: 20 }, (_, i) => (
                <option key={first + i} value={first + i}>
                  {cfgsStudent(first + i).name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {!pickerOnly && (
        <>
          {view.isPending && <p role="status">Loading student…</p>}
          {view.isError && (
            <button onClick={() => void view.refetch()}>
              Retry loading reports
            </button>
          )}
          {view.data && (
            <>
              <p>
                {student.id} · Semester 2 risk estimate{" "}
                <strong>
                  {score == null
                    ? "Unavailable"
                    : (100 * score).toFixed(1) + "%"}
                </strong>
              </p>
              <div
                role={active ? "alert" : "status"}
                className={active ? "pulse-alert" : ""}
              >
                {course && (
                  <strong>
                    {week ? "Replay" : "Baseline"} · Week{" "}
                    {view.data.history[0].week} · Communication · Attendance{" "}
                    {course.attendance}% · Rolling forecast{" "}
                    {course.forecast?.toFixed(1)}%
                  </strong>
                )}
                <p>
                  {active
                    ? "Two low weeks. Arrange an advisor meeting."
                    : week === 3
                      ? "Improving. Attend the next week to confirm recovery."
                      : week === 4
                        ? "Recovered · The attendance alert has cleared."
                        : week === 1
                          ? "One low week · Monitoring"
                          : "Ready for week 1 · Attendance target 80%"}
                </p>
              </div>
              {!advisor && (
                <>
                  {week < 4 && (
                    <button
                      className="aiu-primary-action"
                      disabled={update.isPending}
                      onClick={() => update.mutate(week + 1)}
                    >
                      {
                        [
                          "Start week 1",
                          "Advance to week 2",
                          "Advance to week 3",
                          "Show week 4 recovery",
                        ][week]
                      }
                    </button>
                  )}
                  {week > 0 && (
                    <button
                      disabled={update.isPending}
                      onClick={() => update.mutate(0)}
                    >
                      Restore baseline
                    </button>
                  )}
                  {update.error && <p role="alert">{update.error.message}</p>}
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
