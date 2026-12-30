import { beforeEach, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { studentPortalRouter } from "./studentPortal";
import { verifiedStudentSession } from "./clerkPortal";
import { getDb } from "./db";
vi.mock("./clerkPortal", () => ({ verifiedStudentSession: vi.fn() }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
const where = vi.fn().mockResolvedValue([]);
const caller = () => studentPortalRouter.createCaller({ req: {} as never, res: {} as never });
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(verifiedStudentSession).mockResolvedValue({ clerkUserId: "account-A", linkedStudentId: undefined });
  vi.mocked(getDb).mockReturnValue({ delete: () => ({ where }), select: () => ({ from: () => ({ where }) }) } as never);
});
it("scopes achievement deletion to the verified session, not just the numeric ID", async () => {
  await caller().deleteAchievement(99);
  const query = new PgDialect().sqlToQuery(where.mock.calls[0][0]);
  expect(query.params).toEqual([99, "account-A"]);
});
it("does not expose evidence absent from the owner scope", async () => {
  await expect(caller().achievementEvidence(99)).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect(new PgDialect().sqlToQuery(where.mock.calls[0][0]).params).toEqual([99, "account-A"]);
});
it("rejects unsigned calls before touching the database", async () => {
  vi.mocked(verifiedStudentSession).mockRejectedValue(new Error("No session"));
  await expect(caller().deleteAchievement(99)).rejects.toThrow(); expect(getDb).not.toHaveBeenCalled();
});
