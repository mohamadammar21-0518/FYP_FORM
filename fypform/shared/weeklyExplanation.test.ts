import { it, expect } from "vitest";
import { weeklyEstimates } from "./weeklyModel";
import { weeklyExplanation } from "./weeklyExplanation";
import type { weeklyHistory } from "./progress";
import type { PreviousResult } from "./studentPortal";
const runs = weeklyEstimates(
  [50, 50, 100, 100, 100]
    .map((attendance, i) => ({ week: i + 1, courses: [{ attendance }] }))
    .reverse() as ReturnType<typeof weeklyHistory>,
  { "2025/2026 Semester 1": { gpa: "2.92" } as PreviousResult },
  "Semester 2"
);
it("explains the change using the model’s actual linear contributions", () => {
  const out = weeklyExplanation(runs, 5)!;
  const logit = (p: number) => Math.log(p / (1 - p));
  expect(out.factors.reduce((sum, f) => sum + (f.change ?? 0), 0)).toBeCloseTo(
    logit(out.current.score) - logit(out.previous!.score),
    10
  );
  expect(out.largest?.name).toBe("Recent attendance");
  expect(out.largest?.change).toBeLessThan(0);
  expect(out.factors[0].change).toBe(0);
});
it("uses only the selected week and earlier reports for historical explanations", () => {
  const out = weeklyExplanation(runs, 2)!;
  expect(out.factors[3].value).toBe(0.5);
  expect(out.largest).toBeNull();
  expect(out.state).toBe("review");
  expect(weeklyExplanation(runs, 4)?.state).toBe("review");
  expect(weeklyExplanation(runs, 5)?.state).toBe("cleared");
});
it("does not invent explanations when estimates are absent", () => {
  expect(weeklyExplanation([])).toBeNull();
  expect(weeklyExplanation(runs, 14)).toBeNull();
  expect(weeklyExplanation(runs, 1)?.delta).toBeNull();
});
