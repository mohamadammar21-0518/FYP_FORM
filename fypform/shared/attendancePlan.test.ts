import { it, expect } from "vitest";
import {
  attendancePlanInput,
  calculatePlan,
  scheduledClasses,
} from "./attendancePlan";
it("calculates recovery accurately", () => {
  expect(calculatePlan({ total: 40, held: 20, attended: 14 })).toMatchObject({
    remaining: 20,
    needed: 18,
    current: 70,
    best: 85,
    possible: true,
    status: "advisor_review",
  });
});
it("identifies impossible recovery and completed targets", () => {
  expect(calculatePlan({ total: 20, held: 18, attended: 10 })).toMatchObject({
    remaining: 2,
    needed: 6,
    possible: false,
    status: "advisor_urgent",
  });
  expect(calculatePlan({ total: 20, held: 20, attended: 16 })).toMatchObject({
    remaining: 0,
    needed: 0,
    status: "on_track",
  });
  expect(calculatePlan({ total: 21, held: 0, attended: 0 })).toMatchObject({
    current: null,
    needed: 17,
  });
});
it("rejects inconsistent counts and unconfirmed plans", () => {
  const input = {
    courseCode: "CS201",
    date: "2026-01-01",
    unit: "classes",
    total: 20,
    held: 10,
    attended: 8,
    confirmed: true,
  };
  expect(attendancePlanInput.safeParse(input).success).toBe(true);
  expect(
    attendancePlanInput.safeParse({ ...input, attended: 11 }).success
  ).toBe(false);
  expect(attendancePlanInput.safeParse({ ...input, held: 21 }).success).toBe(
    false
  );
  expect(
    attendancePlanInput.safeParse({ ...input, confirmed: false }).success
  ).toBe(false);
});
it("derives course totals from teaching weeks and classes per week", () => {
  expect(scheduledClasses(14, 2)).toBe(28);
  expect(scheduledClasses(12, 3)).toBe(36);
  expect(scheduledClasses(14, 0)).toBeNull();
  expect(scheduledClasses(14.5, 2)).toBeNull();
  expect(scheduledClasses(53, 2)).toBeNull();
  const input = {
    courseCode: "CS201",
    date: "2026-01-01",
    unit: "classes",
    total: 28,
    held: 10,
    attended: 7,
    confirmed: true,
    teachingWeeks: 14,
    classesPerWeek: 2,
  };
  expect(attendancePlanInput.parse(input)).toMatchObject({
    teachingWeeks: 14,
    classesPerWeek: 2,
    total: 28,
  });
  expect(attendancePlanInput.safeParse({ ...input, total: 30 }).success).toBe(
    false
  );
  expect(
    attendancePlanInput.safeParse({ ...input, classesPerWeek: undefined })
      .success
  ).toBe(false);
  expect(
    attendancePlanInput.safeParse({ ...input, unit: "minutes" }).success
  ).toBe(false);
  expect(calculatePlan(input)).toMatchObject({
    remaining: 18,
    needed: 16,
    possible: true,
  });
});
