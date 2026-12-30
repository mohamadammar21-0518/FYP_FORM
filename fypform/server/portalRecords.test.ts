import { beforeEach, expect, it, vi } from "vitest";
import { studentPortalRouter } from "./studentPortal";
import { getDb } from "./db";
import { verifiedStudentSession } from "./clerkPortal";
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./clerkPortal", () => ({ verifiedStudentSession: vi.fn() }));
const current = { fullName: "Test Student", studentId: "AIU00000001", studentAdvisor: "Test Advisor", intakeYear: "2025/2026 October", semester: "Semester 3" as const, school: "School of Computing and Informatics", programme: "Bachelor in Data Science (Honours)", courseAttendance: [{ courseCode: "TST2001", courseName: "Test Course", attendancePercentage: 76 }], gpa: null, cgpa: null };
const result = { cgpa: "3.50", gpa: "", studentId: current.studentId, courses: [{ code: "TST1001", name: "Earlier course", grade: "A-" }] };
const earlier = { year: "2025/2026", semester: "Semester 1" as const, result, confirmedPeriod: "2025/2026 Semester 1" };
let rows: unknown[][];
const values = vi.fn(); const update = vi.fn(); const returning = vi.fn();
const caller = () => studentPortalRouter.createCaller({ req: {} as never, res: {} as never });
beforeEach(() => {
  vi.clearAllMocks(); rows = [];
  vi.mocked(verifiedStudentSession).mockResolvedValue({ clerkUserId: "owner", linkedStudentId: undefined });
  returning.mockResolvedValue([{ period: earlier.confirmedPeriod, id: 1 }]);
  const insert = { onConflictDoUpdate: update, onConflictDoNothing: () => ({ returning }), returning };
  values.mockReturnValue(insert);
  const chain: any = { from: () => chain, where: () => chain, limit: () => chain, orderBy: () => chain, innerJoin: () => chain, for: () => chain, then: (resolve: (value: unknown) => void) => resolve(rows.shift() ?? []) };
  const db: any = { select: () => chain, insert: () => ({ values }), update: () => ({ set: () => ({ where: update }) }), transaction: (fn: (tx: unknown) => unknown) => fn(db) };
  vi.mocked(getDb).mockReturnValue(db);
});
it("accepts current attendance without final grades", async () => {
  await caller().saveCurrent(current);
  expect(values).toHaveBeenCalledWith(expect.objectContaining({ clerkUserId: "owner", period: "current", data: current }));
});
it("rejects profile identity conflicting with a linked roster", async () => {
  vi.mocked(verifiedStudentSession).mockResolvedValue({ clerkUserId: "owner", linkedStudentId: "AIU00000002" });
  await expect(caller().saveCurrent(current)).rejects.toMatchObject({ code: "BAD_REQUEST" }); expect(values).not.toHaveBeenCalled();
});
it("prevents moving current semester behind previously saved results", async () => {
  rows = [[{ period: "2025/2026 Semester 3", data: result }]];
  await expect(caller().saveCurrent(current)).rejects.toMatchObject({ code: "CONFLICT" });
});
it("requires a current profile before earlier results", async () => {
  await expect(caller().savePrevious(earlier)).rejects.toMatchObject({ code: "BAD_REQUEST" }); expect(values).not.toHaveBeenCalled();
});
it("rejects mismatched printed identity and period", async () => {
  rows = [[{ data: current }]];
  await expect(caller().savePrevious({ ...earlier, result: { ...result, studentId: "AIU00000002" } })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(caller().savePrevious({ ...earlier, confirmedPeriod: "2025/2026 Semester 2" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
});
it("does not silently overwrite a duplicate result", async () => {
  rows = [[{ data: current }]]; returning.mockResolvedValue([]);
  await expect(caller().savePrevious(earlier)).rejects.toMatchObject({ code: "CONFLICT" });
});
it("saves a reviewed result and explicitly replaces it only when requested", async () => {
  rows = [[{ data: current }], [{ data: current }]];
  await caller().savePrevious(earlier);
  expect(values).toHaveBeenCalledWith({ clerkUserId: "owner", period: earlier.confirmedPeriod, data: result });
  await caller().savePrevious({ ...earlier, replace: true }); expect(update).toHaveBeenCalledOnce();
});
it("returns an honest empty workspace for a new student", async () => {
  expect(await caller().workspace()).toEqual({ demoReplay:false, current: null, results: {}, advisorOptions:[],autoEnroll:false,linked:false,assignedAdvisor: null, sharedActions: [] });
});
it("ignores corrupt legacy records instead of displaying invented academic data", async () => {
  rows = [[{ period: "current", data: current }, { period: earlier.confirmedPeriod, data: result }, { period: "broken", data: {} }]];
  const workspace = await caller().workspace(); expect(Object.keys(workspace.results)).toEqual([earlier.confirmedPeriod]); expect(workspace.current?.semester).toBe("Semester 3");
});
it("creates a private achievement and requires roster assignment before sharing", async () => {
  const id = await caller().addAchievement({ category: "Sustainability", title: "Campus clean-up", date: "2026-01-01", issuer: "Club", contribution: "Volunteer" });
  expect(id).toBe(1); expect(values.mock.calls[0][0]).toMatchObject({ clerkUserId: "owner" });
  await expect(caller().shareAchievement({ id: 1, shared: true })).rejects.toMatchObject({ code: "BAD_REQUEST" });
});

it("links a verified new student to the chosen directory advisor",async()=>{
 vi.mocked(verifiedStudentSession).mockResolvedValue({clerkUserId:"owner",linkedStudentId:current.studentId});
 rows=[[],[{id:"selected",name:current.studentAdvisor}],[]];
 await caller().saveCurrent(current);
 expect(values).toHaveBeenCalledWith(expect.objectContaining({id:current.studentId,advisorId:"selected"}));
});
it("rejects an unknown advisor for new verified assignments",async()=>{
 vi.mocked(verifiedStudentSession).mockResolvedValue({clerkUserId:"owner",linkedStudentId:current.studentId});
 rows=[[],[]];
 await expect(caller().saveCurrent(current)).rejects.toMatchObject({code:"BAD_REQUEST"});
});
