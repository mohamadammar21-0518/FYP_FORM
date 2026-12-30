import { it, expect } from "vitest";
import { attendancePlanInput, reconcilePlan } from "./attendancePlan";
import { progressInput, weeklyHistory } from "./progress";
const base = attendancePlanInput.parse({
  courseCode: "CS201",
  date: "2026-01-01",
  unit: "classes",
  total: 28,
  held: 0,
  attended: 0,
  teachingWeeks: 14,
  classesPerWeek: 2,
  throughWeek: 0,
  confirmed: true,
});
const report = (week: number, held = 2, attended = 1) =>
  progressInput.parse({
    week,
    date: "2026-01-02",
    courses: [
      {
        code: "CS201",
        credits: 3,
        attendance: 100,
        held,
        attended,
        repeat: false,
      },
    ],
  });
it("calculates weekly rates and reconciles newest corrections exactly once", () => {
  const reports = [
    { id: 1, data: report(1) },
    { id: 2, data: report(2) },
    { id: 3, data: report(2, 2, 2) },
  ];
  expect(reports[0].data.courses[0].attendance).toBe(50);
  const effective = reconcilePlan(base, weeklyHistory(reports));
  expect(effective.data).toMatchObject({ held: 4, attended: 3, total: 28 });
  expect(effective.sync.throughWeek).toBe(2);
  expect(base.held).toBe(0);
});
it("waits for missing counts and respects the baseline week", () => {
  const history = weeklyHistory([{ id: 1, data: report(2) }]);
  expect(reconcilePlan(base, history)).toMatchObject({
    data: { held: 0 },
    sync: { throughWeek: 0, awaitingWeek: 1 },
  });
  expect(
    reconcilePlan({ ...base, held: 10, attended: 8, throughWeek: 5 }, [
      {
        week: 5,
        date: "2026-01-02",
        courses: [{ code: "CS201", held: 2, attended: 2 }],
      },
    ]).data.held
  ).toBe(10);
  expect(
    reconcilePlan({ ...base, held: 10, throughWeek: undefined }, history).sync
      .legacy
  ).toBe(true);
});
it("rejects inconsistent counts, schedule overflow and invalid baselines", () => {
  expect(() => report(1, 1, 2)).toThrow();
  expect(() =>
    reconcilePlan(base, weeklyHistory([{ id: 1, data: report(1, 30, 30) }]))
  ).toThrow();
  expect(
    attendancePlanInput.safeParse({ ...base, held: 10, attended: 8 }).success
  ).toBe(false);
  expect(report(1, 0, 0).courses[0].attendance).toBeNull();
});
it('accepts historical weekly reports without counting the baseline twice',()=>{
 const plan={...base,held:4,attended:2,throughWeek:2};
 const history=weeklyHistory([{id:1,data:report(1)},{id:2,data:report(2)}]);
 expect(reconcilePlan(plan,history).data).toMatchObject({held:4,attended:2});
 expect(()=>reconcilePlan({...plan,attended:1},history)).toThrow('starting totals');
});
