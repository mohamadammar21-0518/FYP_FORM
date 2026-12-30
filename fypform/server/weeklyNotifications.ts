import { and, eq, like, ne, desc, sql } from "drizzle-orm";
import { attendancePlans } from "../drizzle/schema";
import { reconcilePlan, calculatePlan } from "../shared/attendancePlan";
import {
  portalEvents,
  roster,
  progressSnapshots,
  clerkStudentRecords,
} from "../drizzle/schema";
import { weeklyHistory } from "../shared/progress";
import { weeklyEstimates } from "../shared/weeklyModel";
import {
  previousResultSchema,
  type PreviousResult,
} from "../shared/studentPortal";
import type { getDb } from "./db";

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export async function synchronizeWeekly(
  tx: Tx,
  account: string,
  semester: string,
  intake: string,
  demo = false,
  reset = false
) {
  const [assignment] = await tx
    .select({ student: roster.id, advisor: roster.advisorId })
    .from(roster)
    .innerJoin(
      clerkStudentRecords,
      eq(roster.id, clerkStudentRecords.verifiedStudentId)
    )
    .where(
      and(
        eq(clerkStudentRecords.clerkUserId, account),
        eq(clerkStudentRecords.period, "current")
      )
    );
  if (!assignment?.advisor) return;
  const prefix =
    JSON.stringify([
      demo ? "demo" : "weekly",
      assignment.student,
      assignment.advisor,
      semester,
      intake,
    ]) + ":";
  const scope = and(
    eq(portalEvents.student, assignment.student),
    eq(portalEvents.advisor, assignment.advisor),
    eq(portalEvents.sender, "system"),
    like(portalEvents.eventKey, prefix + "%")
  );
  if (reset) {
    await tx.delete(portalEvents).where(scope);
    return;
  }
  const reports = await tx
    .select({ id: progressSnapshots.id, data: progressSnapshots.data })
    .from(progressSnapshots)
    .where(
      and(
        eq(progressSnapshots.clerkUserId, account),
        eq(progressSnapshots.semester, semester),
        eq(progressSnapshots.intakeYear, intake)
      )
    );
  const weeks = weeklyHistory(reports);
  const sheets = await tx
    .select()
    .from(clerkStudentRecords)
    .where(
      and(
        eq(clerkStudentRecords.clerkUserId, account),
        ne(clerkStudentRecords.period, "current")
      )
    );
  const results: Record<string, PreviousResult> = {};
  for (const sheet of sheets) {
    const parsed = previousResultSchema.safeParse(sheet.data);
    if (parsed.success) results[sheet.period] = parsed.data;
  }
  const notices = new Map<string, string>();
  const plans = await tx
    .select()
    .from(attendancePlans)
    .where(
      and(
        eq(attendancePlans.clerkUserId, account),
        eq(attendancePlans.semester, semester),
        eq(attendancePlans.intakeYear, intake)
      )
    )
    .orderBy(
      desc(sql`${attendancePlans.data}->>'date'`),
      desc(attendancePlans.id)
    );
  const planned = new Set<string>();
  for (const plan of plans) {
    const p = plan.data;
    if (planned.has(p.courseCode)) continue;
    planned.add(p.courseCode);
    let status = calculatePlan(p).status;
    for (const week of [...weeks].sort((a, b) => a.week - b.week)) {
      const effective = reconcilePlan(
        p,
        weeks.filter(w => w.week <= week.week)
      );
      if (
        effective.sync.legacy ||
        effective.sync.awaitingWeek !== null ||
        effective.sync.throughWeek !== week.week ||
        week.week <= (p.throughWeek ?? 0)
      )
        continue;
      const calculation = calculatePlan(effective.data);
      if (calculation.status !== status) {
        notices.set(
          prefix + "plan:" + p.courseCode + ":" + week.week,
          p.courseCode +
            " · Week " +
            week.week +
            " class-count update: " +
            (calculation.status === "on_track"
              ? "attendance recovery confirmed. "
              : calculation.possible
                ? "attendance below 80%; meet your advisor. "
                : "80% cannot be reached within the remaining schedule; contact your advisor. ") +
            calculation.remaining +
            " classes remaining; " +
            calculation.needed +
            " needed for the planning target."
        );
      }
      status = calculation.status;
    }
  }
  const runs = weeklyEstimates(weeks, results, semester);
  for (const [index, run] of runs.entries()) {
    if (run.active !== (runs[index - 1]?.active ?? false))
      notices.set(
        prefix + "model:" + run.week,
        "Week " +
          run.week +
          " · Experimental weekly model: " +
          (run.active
            ? "two elevated estimates. Arrange a review."
            : "two lower estimates. Review signal cleared.")
      );
  }
  const active = new Set<string>();
  for (const week of [...weeks].reverse()) {
    for (const course of week.courses) {
      const key = prefix + course.code + ":" + week.week;
      if (course.streak >= 2 && !active.has(course.code)) {
        active.add(course.code);
        notices.set(
          key,
          course.code +
            " · Two low attendance weeks through Week " +
            week.week +
            ". Contact your advisor."
        );
      } else if (
        active.has(course.code) &&
        course.attendance !== null &&
        course.attendance >= 80
      ) {
        const previous = weeks
          .find(w => w.week === week.week - 1)
          ?.courses.find(c => c.code === course.code);
        const rates = weeks
          .filter(w => w.week <= week.week)
          .map(w => w.courses.find(c => c.code === course.code)?.attendance)
          .filter((v): v is number => v != null);
        if (
          (previous?.attendance ?? 0) >= 80 &&
          rates.reduce((a, b) => a + b, 0) >= 80 * rates.length
        ) {
          active.delete(course.code);
          notices.set(
            key,
            course.code +
              " · Week " +
              week.week +
              " recovery confirmed across weekly reports."
          );
        }
      }
    }
  }
  const previous = await tx.select().from(portalEvents).where(scope);
  for (const event of previous)
    if (!notices.has(event.eventKey))
      await tx.delete(portalEvents).where(eq(portalEvents.id, event.id));
  for (const [eventKey, body] of notices) {
    if (previous.some(e => e.eventKey === eventKey && e.body === body))
      continue;
    await tx
      .insert(portalEvents)
      .values({
        student: assignment.student,
        advisor: assignment.advisor,
        eventKey,
        body,
        sender: "system",
        kind: "weekly",
      })
      .onConflictDoUpdate({
        target: portalEvents.eventKey,
        set: { body, studentRead: false, advisorRead: false },
      });
  }
}
