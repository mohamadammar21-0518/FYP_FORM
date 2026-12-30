import "dotenv/config";
import { it, expect, vi } from "vitest";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { advisors, roster, clerkStudentRecords } from "../drizzle/schema";
import { progressRouter } from "./progress";
import { consultationsRouter } from "./consultations";
import { verifiedStudentSession, requireClerkAdvisor } from "./clerkPortal";
let activeDb: any;
vi.mock("./db", () => ({ getDb: () => activeDb }));
vi.mock("./clerkPortal", () => ({
  verifiedStudentSession: vi.fn(),
  requireClerkAdvisor: vi.fn(),
  requireClerkAdmin: vi.fn(),
}));
it.skipIf(process.env.RUN_DB_FLOW !== "true")(
  "connects weekly class counts, predictions and shared alerts, including correction, recovery and missing weeks",
  async () => {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.DATABASE_SSL === "disable"
          ? false
          : { rejectUnauthorized: true },
    });
    const rollback = new Error("rollback count flow");
    const sid = "AIU99887766",
      account = "count-flow-" + Date.now(),
      aid = account + "-advisor";
    try {
      await expect(
        drizzle(pool).transaction(async tx => {
          activeDb = tx;
          await tx.insert(advisors).values({
            id: aid,
            name: "Temporary count test advisor",
            keyHash: "x".repeat(64),
          });
          await tx.insert(roster).values({
            id: sid,
            name: "Temporary count test student",
            advisorId: aid,
            keyHash: "x".repeat(64),
          });
          await tx.insert(clerkStudentRecords).values([
            {
              clerkUserId: account,
              period: "current",
              verifiedStudentId: sid,
              data: {
                fullName: "Temporary count test student",
                studentId: sid,
                studentAdvisor: "Temporary count test advisor",
                intakeYear: "2025/2026 October",
                semester: "Semester 2",
                school: "School of Computing and Informatics",
                programme: "Bachelor in Data Science (Honours)",
                courseAttendance: [
                  {
                    courseCode: "CS201",
                    courseName: "Course 201",
                    attendancePercentage: null,
                  },
                ],
                gpa: null,
                cgpa: null,
              },
            },
            {
              clerkUserId: account,
              period: "2025/2026 Semester 1",
              data: {
                gpa: "2.92",
                cgpa: "2.92",
                courses: [
                  { code: "CS101", name: "Previous course", grade: "B" },
                ],
              },
            },
          ]);
          vi.mocked(verifiedStudentSession).mockResolvedValue({
            clerkUserId: account,
            linkedStudentId: sid,
          });
          vi.mocked(requireClerkAdvisor).mockResolvedValue(aid);
          const ctx = { req: {} as never, res: {} as never },
            api = progressRouter.createCaller(ctx),
            messages = consultationsRouter.createCaller(ctx);
          await api.savePlan({
            courseCode: "CS201",
            date: "2026-01-01",
            unit: "classes",
            total: 28,
            held: 0,
            attended: 0,
            throughWeek: 0,
            teachingWeeks: 14,
            classesPerWeek: 2,
            confirmed: true,
          });
          const save = (week: number, attended: number, held = 2) =>
            api.save({
              week,
              date: "2026-01-02",
              courses: [
                {
                  code: "CS201",
                  credits: 3,
                  attendance: null,
                  held,
                  attended,
                  repeat: false,
                },
              ],
            });
          for (const week of [1, 2, 3, 4, 5]) {
            await save(week, week < 3 ? 1 : 2);
            const own = await api.planMine();
            expect(await api.planAssigned(sid)).toEqual(own);
            expect(own[0].data.held).toBe(week * 2);
            expect(own[0].calculation.remaining).toBe(28 - week * 2);
            const mine = await api.mine(),
              staff = await api.advisorView(sid);
            expect(staff.runs).toEqual(mine.runs);
            expect(
              (await api.weeklyRoster()).find(r => r.id === sid)?.score
            ).toBe(mine.runs.at(-1)?.score ?? null);
            if (week === 2) expect(mine.runs.at(-1)?.active).toBe(true);
          }
          expect((await api.mine()).runs.at(-1)?.active).toBe(false);
          expect((await api.planMine())[0].data.attended).toBe(8);
          expect(
            (await api.weeklyRoster()).find(r => r.id === sid)?.attendance.CS201
          ).toBe(80);
          expect((await api.planAlerts()).some(p => p.studentId === sid)).toBe(
            false
          );
          const studentFeed = await messages.feed({
              identity: { role: "student" },
            }),
            advisorFeed = await messages.feed({
              identity: { role: "advisor", student: sid },
            });
          for (const text of [
            "two elevated estimates",
            "two lower estimates",
            "class-count update: attendance recovery confirmed",
          ]) {
            expect(studentFeed.messages.some(m => m.body.includes(text))).toBe(
              true
            );
            expect(advisorFeed.messages.some(m => m.body.includes(text))).toBe(
              true
            );
          }
          await save(2, 2);
          await save(2, 2);
          expect((await api.planMine())[0].data).toMatchObject({
            held: 10,
            attended: 9,
          });
          expect(
            (await messages.feed({ identity: { role: "student" } })).messages
              .length
          ).toBe(
            (
              await messages.feed({
                identity: { role: "advisor", student: sid },
              })
            ).messages.length
          );
          const before = await api.mine();
          await expect(save(6, 100, 100)).rejects.toMatchObject({
            code: "BAD_REQUEST",
          });
          expect((await api.mine()).weekly).toEqual(before.weekly);
          await save(7, 2);
          expect((await api.planMine())[0]).toMatchObject({
            data: { held: 10 },
            sync: { throughWeek: 5, awaitingWeek: 6 },
          });
          await save(6, 2);
          expect((await api.planMine())[0]).toMatchObject({
            data: { held: 14, attended: 13 },
            sync: { throughWeek: 7, awaitingWeek: null },
          });
          await api.savePlan({
            courseCode: "CS201",
            date: "2026-01-03",
            unit: "classes",
            total: 28,
            held: 14,
            attended: 13,
            throughWeek: 7,
            teachingWeeks: 14,
            classesPerWeek: 2,
            confirmed: true,
          });
          await save(2, 2);
          expect((await api.planMine())[0].data).toMatchObject({
            held: 14,
            attended: 13,
          });
          await save(8, 2);
          expect((await api.planMine())[0]).toMatchObject({
            data: { held: 16, attended: 15 },
            calculation: { remaining: 12, needed: 8 },
          });
          expect(await api.planAssigned(sid)).toEqual(await api.planMine());
          vi.mocked(requireClerkAdvisor).mockResolvedValueOnce("unassigned");
          await expect(api.planAssigned(sid)).rejects.toMatchObject({
            code: "NOT_FOUND",
          });
          throw rollback;
        })
      ).rejects.toBe(rollback);
    } finally {
      await pool.end();
    }
  },
  45000
);
