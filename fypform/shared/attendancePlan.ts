import { z } from "zod";
export function scheduledClasses(weeks: number, classesPerWeek: number) {
  if (
    !Number.isInteger(weeks) ||
    weeks < 1 ||
    weeks > 52 ||
    !Number.isInteger(classesPerWeek) ||
    classesPerWeek < 1 ||
    classesPerWeek > 50
  )
    return null;
  return weeks * classesPerWeek;
}
export const attendancePlanInput = z
  .object({
    courseCode: z.string().trim().min(1).max(18),
    date: z.iso.date().refine(
      d =>
        d <=
        new Intl.DateTimeFormat("sv-SE", {
          timeZone: "Asia/Kuala_Lumpur",
        }).format(new Date()),
      "Reporting date cannot be in the future."
    ),
    unit: z.enum(["classes", "minutes"]),
    total: z.number().int().min(1).max(100000),
    held: z.number().int().min(0).max(100000),
    attended: z.number().int().min(0).max(100000),
    teachingWeeks: z.number().int().min(1).max(52).optional(),
    classesPerWeek: z.number().int().min(1).max(50).optional(),
    throughWeek: z.number().int().min(0).max(52).optional(),
    confirmed: z.literal(true),
    timetableName: z.string().max(160).default(""),
    timetableText: z.string().max(30000).default(""),
  })
  .refine(
    v => v.throughWeek !== 0 || v.held === 0,
    "Week 0 must have zero held and attended classes."
  )
  .refine(
    v =>
      v.throughWeek === undefined ||
      v.teachingWeeks === undefined ||
      v.throughWeek <= v.teachingWeeks,
    "The baseline week cannot exceed the semester length."
  )
  .refine(
    v => v.attended <= v.held && v.held <= v.total,
    "Attended must not exceed held, and held must not exceed total scheduled."
  )
  .refine(
    v =>
      (v.teachingWeeks === undefined && v.classesPerWeek === undefined) ||
      (v.unit === "classes" &&
        v.teachingWeeks !== undefined &&
        v.classesPerWeek !== undefined &&
        scheduledClasses(v.teachingWeeks, v.classesPerWeek) === v.total),
    "Scheduled classes must equal teaching weeks × classes per week. Use manual totals for timetable exceptions."
  );
export type AttendancePlan = z.infer<typeof attendancePlanInput>;
/** Baseline + latest correction of each consecutive weekly report. Never infer counts. */
export function reconcilePlan(
  plan: AttendancePlan,
  history: {
    week: number;
    date: string;
    courses: { code: string; held?: number; attended?: number }[];
  }[]
) {
  const baseline = plan.throughWeek ?? (plan.held === 0 ? 0 : undefined);
  const data = { ...plan };
  if (plan.unit !== "classes" || baseline === undefined)
    return {
      data,
      sync: {
        throughWeek: baseline ?? null,
        awaitingWeek: null as number | null,
        legacy: true,
      },
    };
  const historical=history.filter(w=>w.week<=baseline).flatMap(w=>w.courses.filter(c=>c.code===plan.courseCode&&c.held!==undefined&&c.attended!==undefined));
  if(historical.reduce((sum,c)=>sum+c.held!,0)>plan.held||historical.reduce((sum,c)=>sum+c.attended!,0)>plan.attended||historical.reduce((sum,c)=>sum+c.held!-c.attended!,0)>plan.held-plan.attended)throw Error("Historical weekly counts exceed the saved starting totals for "+plan.courseCode+". Correct the starting totals or the report.");
  const known = history
    .filter(w => w.week > baseline)
    .flatMap(w =>
      w.courses.filter(c => c.code === plan.courseCode && c.held !== undefined)
    );
  if (plan.held + known.reduce((sum, c) => sum + c.held!, 0) > plan.total)
    throw Error(
      "Reported classes exceed the semester schedule for " +
        plan.courseCode +
        ". Check the timetable or weekly counts."
    );
  let through = baseline;
  const end = Math.max(baseline, ...history.map(w => w.week));
  for (let week = baseline + 1; week <= end; week++) {
    const report = history.find(w => w.week === week),
      course = report?.courses.find(c => c.code === plan.courseCode);
    if (course?.held === undefined || course.attended === undefined)
      return {
        data,
        sync: { throughWeek: through, awaitingWeek: week, legacy: false },
      };
    if (plan.teachingWeeks !== undefined && week > plan.teachingWeeks)
      throw Error("Teaching week exceeds the saved semester length.");
    data.held += course.held;
    data.attended += course.attended;
    through = week;
    if (data.held > plan.total)
      throw Error(
        "Weekly classes exceed the semester schedule for " +
          plan.courseCode +
          ". Correct the report or update the timetable."
      );
  }
  return {
    data,
    sync: {
      throughWeek: through,
      awaitingWeek: null as number | null,
      legacy: false,
    },
  };
}
export function calculatePlan(
  p: Pick<AttendancePlan, "total" | "held" | "attended">
) {
  const remaining = p.total - p.held,
    target = Math.ceil((p.total * 80) / 100),
    needed = Math.max(0, target - p.attended);
  return {
    remaining,
    needed,
    target,
    current: p.held ? (p.attended / p.held) * 100 : null,
    best: ((p.attended + remaining) / p.total) * 100,
    possible: needed <= remaining,
    status:
      needed > remaining
        ? "advisor_urgent"
        : p.held > 0 && p.attended / p.held < 0.8
          ? "advisor_review"
          : "on_track",
  };
}
