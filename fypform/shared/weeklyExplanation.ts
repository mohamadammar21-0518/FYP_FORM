import model from "./weekly-model.json";
import type { weeklyEstimates } from "./weeklyModel";
export function weeklyExplanation(
  runs: ReturnType<typeof weeklyEstimates>,
  week?: number
) {
  const index =
    week == null ? runs.length - 1 : runs.findIndex(r => r.week === week);
  const current = runs[index];
  if (!current) return null;
  const previous = runs[index - 1];
  const mean = (end: number) =>
    runs.slice(0, end + 1).reduce((sum, r) => sum + r.rate, 0) / (end + 1);
  const values = [current.gpa, current.rate, current.recent, mean(index)];
  const prior = previous
    ? [previous.gpa, previous.rate, previous.recent, mean(index - 1)]
    : null;
  const names = [
    "Semester 1 GPA",
    "This week’s attendance",
    "Recent attendance",
    "Attendance across reported weeks",
  ];
  const descriptions = [
    "Your saved GPA, out of 4.00.",
    "Attendance reported for this week.",
    "Average over up to three recent weeks.",
    "Average across the reported weeks so far.",
  ];
  const factors = values.map((value, i) => ({
    name: names[i],
    description: descriptions[i],
    value,
    previous: prior?.[i] ?? null,
    unit: i === 0 ? "gpa" : "percent",
    change: prior
      ? value === prior[i]
        ? 0
        : model.coefficients[i] * (value - prior[i])
      : null,
  }));
  const changed = factors
    .filter(f => f.change != null && Math.abs(f.change) > 1e-10)
    .sort((a, b) => Math.abs(b.change!) - Math.abs(a.change!));
  const reviewedBefore = runs.slice(0, index).some(r => r.active);
  const state = current.active
    ? "review"
    : current.score >= model.threshold
      ? "watch"
      : reviewedBefore
        ? "cleared"
        : "monitoring";
  const message = current.active
    ? current.score < model.threshold
      ? "One lower estimate is a good start. The review stays open until there are two lower weeks in a row."
      : "Two elevated estimates triggered a review. Agree a practical next step with your advisor."
    : current.score >= model.threshold
      ? "This week is above the review line. A second elevated week in a row would trigger a review."
      : previous?.active
        ? "Two lower estimates in a row cleared the review. Keep reporting your attendance."
        : reviewedBefore
          ? "The earlier review is cleared. Keep your weekly reports up to date."
          : "This estimate is below the review line. Keep attending and reporting each week.";
  return {
    current,
    previous,
    delta: previous ? (current.score - previous.score) * 100 : null,
    factors,
    largest: changed[0] ?? null,
    state,
    message,
  };
}
