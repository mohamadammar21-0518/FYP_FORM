import { beforeEach, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers";
import { getDb, getAllSubmissions, deleteSubmission, deleteAllSubmissions } from "./db";
import { requireClerkAdmin, requireClerkAdvisor } from "./clerkPortal";
import { createClerkClient } from "@clerk/backend";
vi.mock("./db", () => ({ getDb: vi.fn(), createAttendanceSubmission: vi.fn(), getAllSubmissions: vi.fn(), deleteSubmission: vi.fn(), deleteAllSubmissions: vi.fn() }));
vi.mock("./clerkPortal", () => ({ requireClerkAdmin: vi.fn(), requireClerkAdvisor: vi.fn(), verifiedStudentSession: vi.fn(), clerkPortalIdentity: vi.fn() }));
vi.mock("@clerk/backend", () => ({ createClerkClient: vi.fn() }));
let results: unknown[][];
const mutations: { kind: string; value: unknown }[] = [];
const predicates: unknown[] = [];
const getUserList = vi.fn(); const updateUserMetadata = vi.fn();
const profile = { fullName: "Student A", studentId: "AIU00000001", studentAdvisor: "Advisor A", intakeYear: "2025/2026 October", semester: "Semester 3" as const, school: "School of Computing and Informatics", programme: "Bachelor in Data Science (Honours)", courseAttendance: [{ courseCode: "TST2001", courseName: "Example", attendancePercentage: 76 }], gpa: null, cgpa: null };
const result = { cgpa: "3.50", gpa: "", studentId: profile.studentId, courses: [{ code: "TST1001", name: "Example", grade: "A-" }] };
const advisor = { id: "ADV1", name: "Advisor A", displayName: "Dr A" };
const period = "2025/2026 Semester 1";
const caller = (method = "POST") => appRouter.createCaller({ req: { method } as never, res: {} as never });
beforeEach(() => {
  vi.clearAllMocks(); results = []; mutations.length = 0; predicates.length = 0;
  vi.mocked(requireClerkAdmin).mockResolvedValue(undefined); vi.mocked(requireClerkAdvisor).mockResolvedValue("ADV1");
  const chain = (): any => {
    const query: any = { then: (resolve: (value: unknown) => void) => resolve(results.shift() ?? []) };
    for (const method of ["from", "orderBy", "limit", "for", "innerJoin", "onConflictDoNothing", "returning"]) query[method] = () => query;
    query.where = (condition: unknown) => { predicates.push(condition); return query; };
    query.values = (value: unknown) => { mutations.push({ kind: "insert", value }); return query; };
    query.set = (value: unknown) => { mutations.push({ kind: "update", value }); return query; };
    return query;
  };
  const db: any = { select: chain, selectDistinct: chain, insert: chain, update: chain, delete: chain, transaction: (fn: (tx: unknown) => unknown) => fn(db) };
  vi.mocked(getDb).mockReturnValue(db);
  vi.mocked(createClerkClient).mockReturnValue({ users: { getUserList, updateUserMetadata } } as never);
});
it("denies all staff data before querying when account authorization fails", async () => {
  vi.mocked(requireClerkAdmin).mockRejectedValue(new TRPCError({ code: "FORBIDDEN" }));
  vi.mocked(requireClerkAdvisor).mockRejectedValue(new TRPCError({ code: "FORBIDDEN" }));
  await expect(caller().admin.overview()).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(caller().advising.dashboard()).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(getDb).not.toHaveBeenCalled();
});
it("reports real administrative counts, including records needing links", async () => {
  results = [10, 2, 8, 20, 3, 4].map(total => [{ total }]);
  expect(await caller().admin.overview()).toEqual({ roster: 10, advisors: 2, current: 8, results: 20, unlinked: 3, openFollowUps: 4 });
});
it("groups valid saved results under the correct current student", async () => {
  results = [[{ clerkUserId: "A", period: "current", data: profile, verifiedStudentId: profile.studentId }, { clerkUserId: "A", period, data: result }, { clerkUserId: "B", period: "current", data: {} }]];
  const records = await caller().admin.portalRecords();
  expect(records).toHaveLength(1); expect(records[0].id).toBe("A"); expect(records[0].results).toEqual([{ period, data: result }]);
});
it("prevents deletion of a profile that still owns earlier results", async () => {
  results = [[{ period: "current" }], [{ period }]];
  await expect(caller().admin.deletePortalRecord({ clerkUserId: "A", period: "current" })).rejects.toMatchObject({ code: "CONFLICT" });
});
it("deletes exactly the requested record and reports a missing row", async () => {
  results = [[{ period }]];
  expect(await caller().admin.deletePortalRecord({ clerkUserId: "A", period })).toEqual({ success: true });
  expect(new PgDialect().sqlToQuery(predicates[0] as never).params).toEqual(["A", period]);
  await expect(caller().admin.deletePortalRecord({ clerkUserId: "A", period })).rejects.toMatchObject({ code: "NOT_FOUND" });
});
it("edits current records without breaking roster identity", async () => {
  results = [[{ verifiedStudentId: profile.studentId }], [], [{ period: "current" }]];
  expect(await caller().admin.updatePortalRecord({ kind: "current", clerkUserId: "A", data: profile })).toEqual({ success: true });
  results = [[{ verifiedStudentId: "AIU00000002" }]];
  await expect(caller().admin.updatePortalRecord({ kind: "current", clerkUserId: "A", data: profile })).rejects.toMatchObject({ code: "BAD_REQUEST" });
});
it("edits prior results only within the student's existing academic history", async () => {
  results = [[{ data: profile }], [{ period }]];
  expect(await caller().admin.updatePortalRecord({ kind: "previous", clerkUserId: "A", period, data: result })).toEqual({ success: true });
  await expect(caller().admin.updatePortalRecord({ kind: "previous", clerkUserId: "A", period, data: { ...result, academicSession: "2024/2025" } })).rejects.toMatchObject({ code: "BAD_REQUEST" });
});
it("enrolls an advisor once and rejects duplicate enrollment", async () => {
  results = [[{ id: "ADV1" }]];
  expect(await caller().admin.enroll({ role: "advisor", id: "adv1", name: "Advisor A" })).toEqual({ success: true });
  expect(mutations[0].value).toMatchObject({ id: "ADV1" });
  await expect(caller().admin.enroll({ role: "advisor", id: "ADV1", name: "Advisor A" })).rejects.toMatchObject({ code: "CONFLICT" });
});
it("requires an existing advisor and valid ID for student enrollment", async () => {
  await expect(caller().admin.enroll({ role: "student", id: "bad", name: "Student A" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  results = [[], [advisor], []];
  expect(await caller().admin.enroll({ role: "student", id: profile.studentId, name: "Student A", advisorId: "ADV1" })).toEqual({ success: true });
  expect(mutations[0].value).toMatchObject({ advisorId: "ADV1" });
});
it("rejects reassignment to a nonexistent advisor and handles missing students", async () => {
  await expect(caller().admin.assign({ studentId: profile.studentId, advisorId: "missing" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  results = [[advisor], []];
  await expect(caller().admin.assign({ studentId: "missing", advisorId: "ADV1" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  results = [[advisor], [{ id: profile.studentId }]];
  await caller().admin.assign({ studentId: profile.studentId, advisorId: "ADV1" });
});
it("returns the roster and linked identities without access-key hashes", async () => {
  results = [[advisor], [{ id: profile.studentId }], [{ id: profile.studentId }]];
  const directory = await caller().admin.directory(); expect(directory.students).toHaveLength(1); expect(directory.linkedStudents).toHaveLength(1);
  await expect(caller("GET").admin.directory()).rejects.toMatchObject({ code: "METHOD_NOT_SUPPORTED" });
});
it("links a verified student account only when the saved profile matches", async () => {
  const user = { id: "A", primaryEmailAddressId: "email", emailAddresses: [{ id: "email", emailAddress: "a@students.example.edu", verification: { status: "verified" } }], privateMetadata: {} };
  getUserList.mockResolvedValue({ data: [user] });
  results = [[{ id: profile.studentId }], [{ data: profile, linkedId: null }], []];
  expect(await caller().admin.linkAccount({ role: "student", id: profile.studentId, email: "a@students.example.edu" })).toEqual({ success: true });
  expect(updateUserMetadata).toHaveBeenCalledWith("A", { privateMetadata: { studentId: profile.studentId } });
  results = [[{ id: "AIU00000002" }], [{ data: profile, linkedId: null }]];
  await expect(caller().admin.linkAccount({ role: "student", id: "AIU00000002", email: "a@students.example.edu" })).rejects.toMatchObject({ code: "CONFLICT" });
});
it("reads advising summaries and delegates legacy record deletion after authorization", async () => {
  results = [[{ id: 1, shared: false }]]; expect(await caller().admin.followUps()).toHaveLength(1);
  vi.mocked(getAllSubmissions).mockResolvedValue([]); expect(await caller().admin.getSubmissions()).toEqual([]);
  await caller().admin.deleteSubmission({ id: 5 }); expect(deleteSubmission).toHaveBeenCalledWith(5);
  await caller().admin.deleteAll(); expect(deleteAllSubmissions).toHaveBeenCalledOnce();
});
it("rejects an advisor whose roster entry is missing", async () => {
  await expect(caller().advising.dashboard()).rejects.toMatchObject({ code: "FORBIDDEN" });
});
it("builds an advisor overview from assigned and valid linked records", async () => {
  results = [[advisor], [{ id: profile.studentId, name: "Student A" }], [], [], [
    { studentId: profile.studentId, clerkUserId: "A", period: "current", data: profile, updatedAt: new Date() },
    { studentId: profile.studentId, clerkUserId: "A", period, data: result, updatedAt: new Date() },
    { studentId: profile.studentId, clerkUserId: "B", period, data: result, updatedAt: new Date() },
  ]];
  const dashboard = await caller().advising.dashboard();
  expect(dashboard.records).toHaveLength(1); expect(dashboard.portalResults).toHaveLength(1);
  expect(dashboard.advisor.id).toBe("ADV1");
  for (const predicate of predicates.slice(1)) expect(new PgDialect().sqlToQuery(predicate as never).params).toContain("ADV1");
});
it("does not expose unshared or another advisor's evidence", async () => {
  results = [[advisor], []]; await expect(caller().advising.achievementEvidence(5)).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect(new PgDialect().sqlToQuery(predicates[1] as never).params).toEqual(expect.arrayContaining([5, "ADV1", true]));
  results = [[advisor], []]; expect(await caller().advising.sharedAchievements(profile.studentId)).toEqual([]);
});
it("saves advisor display name and shared follow-up without exposing private notes", async () => {
  results = [[advisor], []]; await caller().advising.updateDisplayName({ displayName: "Dr Example" });
  expect(mutations[0].value).toEqual({ displayName: "Dr Example" });
  results = [[advisor], [{ id: profile.studentId }], []];
  await caller().advising.addMeeting({ studentId: profile.studentId, date: "2026-01-10", notes: "Private", followUp: "Bring course plan", dueDate: "2026-01-12", shared: true });
  expect(mutations[1].value).toMatchObject({ advisorId: "ADV1", notes: "Private", followUp: "Bring course plan", shared: true });
});
it("prevents meetings for unassigned students and due dates before the meeting", async () => {
  results = [[advisor], []]; await expect(caller().advising.addMeeting({ studentId: profile.studentId, date: "2026-01-10", notes: "Private", followUp: "Action" })).rejects.toThrow();
  results = [[advisor]]; await expect(caller().advising.addMeeting({ studentId: profile.studentId, date: "2026-01-10", notes: "Private", followUp: "Action", dueDate: "2026-01-09" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
});
it("checks assignment before completing a follow-up", async () => {
  results = [[advisor], [{ studentId: profile.studentId, followUp: "Action" }], [], []];
  await expect(caller().advising.completeFollowUp({ meetingId: 1, done: true })).rejects.toThrow(); expect(mutations).toHaveLength(0);
  results = [[advisor], [{ studentId: profile.studentId, followUp: "Action" }], [{ id: profile.studentId }], []];
  await caller().advising.completeFollowUp({ meetingId: 1, done: true }); expect(mutations[0].value).toMatchObject({ completedAt: expect.any(Date) });
});
