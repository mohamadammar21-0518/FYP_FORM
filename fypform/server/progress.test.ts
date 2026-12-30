import { beforeEach, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { progressRouter } from "./progress";
import { verifiedStudentSession, requireClerkAdvisor } from "./clerkPortal";
import { getDb } from "./db";
vi.mock("./clerkPortal", () => ({ verifiedStudentSession: vi.fn(), requireClerkAdvisor: vi.fn() }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
const caller = () => progressRouter.createCaller({ req: {} as never, res: {} as never });
beforeEach(() => { vi.clearAllMocks(); vi.mocked(verifiedStudentSession).mockResolvedValue({ clerkUserId: "account-A", linkedStudentId: undefined }); });
it("does not permit unsigned progress reads", async () => {
  vi.mocked(verifiedStudentSession).mockRejectedValue(new Error("No session"));
  await expect(caller().mine()).rejects.toThrow(); expect(getDb).not.toHaveBeenCalled();
});
it("does not allow unlinked students to send advisor requests", async () => {
  await expect(caller().request({ message: "Please help with my workload" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(getDb).not.toHaveBeenCalled();
});
it("requires both assigned advisor and requested student when resolving an account", async () => {
  vi.mocked(requireClerkAdvisor).mockResolvedValue("advisor-A");
  const where = vi.fn().mockResolvedValue([]);
  vi.mocked(getDb).mockReturnValue({ select: () => ({ from: () => ({ innerJoin: () => ({ where }) }) }) } as never);
  await expect(caller().advisorView("AIU24102204")).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect(new PgDialect().sqlToQuery(where.mock.calls[0][0]).params).toEqual(["AIU24102204", "advisor-A"]);
});
