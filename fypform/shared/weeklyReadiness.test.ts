import { it, expect } from "vitest";
import { weeklyReadiness } from "./weeklyModel";
import type { PreviousResult } from "./studentPortal";
import type { weeklyHistory } from "./progress";
const results = { "2026/2027 Semester 1": { gpa: "3.10" } as PreviousResult };
it("identifies the personal-workspace case: GPA saved but no weekly reports", () => {
  expect(weeklyReadiness([], results, "Semester 2")).toMatchObject({
    gpaReady: true,
    ready: false,
    reason: "week",
  });
  expect(weeklyReadiness([], results, "Semester 2").message).toContain(
    "Week 1"
  );
});
it("distinguishes missing GPA, unsupported semester and incomplete attendance", () => {
  expect(weeklyReadiness([], {}, "Semester 2").reason).toBe("gpa");
  expect(weeklyReadiness([], results, "Semester 3").reason).toBe("semester");
  const history = [{ week: 1, courses: [{ attendance: null }] }] as ReturnType<
    typeof weeklyHistory
  >;
  expect(weeklyReadiness(history, results, "Semester 2").reason).toBe(
    "incomplete"
  );
});
it("does not accept later reports as a replacement for Week 1", () => {
  const history = [{ week: 2, courses: [{ attendance: 90 }] }] as ReturnType<
    typeof weeklyHistory
  >;
  expect(weeklyReadiness(history, results, "Semester 2").message).toContain(
    "Week 1"
  );
  expect(
    weeklyReadiness([{ ...history[0], week: 1 }], results, "Semester 2").ready
  ).toBe(true);
});
