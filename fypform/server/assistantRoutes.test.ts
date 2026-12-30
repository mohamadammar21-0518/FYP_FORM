import express from "express";
import type { Server } from "node:http";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { installAssistant } from "./assistantRoutes";
import { verifiedStudentSession, requireClerkAdvisor } from "./clerkPortal";
import { getDb } from "./db";
import { TRPCError } from "@trpc/server";
import { PgDialect } from "drizzle-orm/pg-core";
vi.mock("./clerkPortal", () => ({ verifiedStudentSession: vi.fn(), requireClerkAdvisor: vi.fn() }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
let server: Server; let url: string;
let queryResults: unknown[][];
const nativeFetch = globalThis.fetch;
const values = vi.fn().mockResolvedValue([]);
const where = vi.fn();
beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubEnv("AI_PROVIDER", "openai");
  queryResults = [];
  vi.stubEnv("OPENAI_API_KEY", "test-only"); vi.stubEnv("OPENAI_STUDENT_CHAT_MODEL", "test-model");
  vi.mocked(verifiedStudentSession).mockResolvedValue({ clerkUserId: "owner-A", linkedStudentId: undefined });
  vi.mocked(requireClerkAdvisor).mockResolvedValue("ADV1");
  const chain: any = { from: () => chain, innerJoin: () => chain, where: (...args: unknown[]) => { where(...args); return chain; }, orderBy: () => chain, limit: async () => queryResults.shift() ?? [], then: (resolve: (rows: unknown[]) => void) => resolve(queryResults.shift() ?? []) };
  vi.mocked(getDb).mockReturnValue({ select: () => chain, insert: () => ({ values }), delete: () => chain } as never);
  const app = express(); app.use(express.json()); installAssistant(app);
  server = await new Promise(resolve => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const address = server.address(); url = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
});
afterEach(async () => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); });
const post = (body: unknown, role = "student") => nativeFetch(url + "/api/assistant/chat?role=" + role, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
it("history is scoped to the verified owner and role", async () => {
  expect((await nativeFetch(url + "/api/assistant/history")).status).toBe(200);
  expect(new PgDialect().sqlToQuery(where.mock.calls[0][0]).params).toEqual(["owner-A", "student"]);
});
it("uses advisor authorization rather than trusting the role parameter", async () => {
  vi.mocked(requireClerkAdvisor).mockRejectedValue(new TRPCError({ code: "FORBIDDEN" }));
  expect((await post({ question: "Students?" }, "advisor")).status).toBe(403);
  expect(getDb).not.toHaveBeenCalled();
});
it("rejects unknown roles and invalid questions", async () => {
  expect((await post({ question: "Hello" }, "admin")).status).toBe(403);
  expect((await post({ question: " " })).status).toBe(400);
  expect((await post({ question: "x".repeat(2001) })).status).toBe(400);
});
it("fails clearly when no API key is configured", async () => {
  vi.stubEnv("OPENAI_API_KEY", "");
  expect((await post({ question: "Hello" })).status).toBe(503);
});
it("streams a complete answer and persists only to the authenticated account", async () => {
  const provider = vi.fn().mockResolvedValue(new Response('data: {"type":"response.output_text.delta","delta":"Review your results [PORTAL-2]."}\n\ndata: {"type":"response.completed"}\n\n'));
  vi.stubGlobal("fetch", provider);
  const response = await post({ question: "How do I review results?", includeRecords: false });
  const body = await response.text();
  expect(response.status).toBe(200); expect(body).toContain('"type":"done"');
  expect(values).toHaveBeenCalledWith(expect.objectContaining({ accountId: "owner-A", role: "student", answer: "Review your results [PORTAL-2]." }));
  const payload = JSON.parse(provider.mock.calls[0][1].body);
  expect(payload.store).toBe(false); expect(payload.instructions).toContain("Never invent university policy");
  expect(payload.input[0].content).toContain("Record access not enabled");
});
it("routes Groq explanations to Groq with its own key and model",async()=>{
  vi.stubEnv("AI_PROVIDER","groq"); vi.stubEnv("GROQ_API_KEY","groq-test-only"); vi.stubEnv("GROQ_CHAT_MODEL","openai/gpt-oss-20b");
  const provider=vi.fn().mockResolvedValue(new Response('data: {"type":"response.output_text.delta","delta":"Keep reporting attendance."}\n\ndata: {"type":"response.completed"}\n\n'));
  vi.stubGlobal("fetch",provider);
  const response=await post({question:"Explain my weekly attendance"});
  expect(await response.text()).toContain('"type":"done"');
  expect(provider.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/responses");
  expect(provider.mock.calls[0][1].headers.Authorization).toBe("Bearer groq-test-only");
  expect(JSON.parse(provider.mock.calls[0][1].body).model).toBe("openai/gpt-oss-20b");
});
it("does not silently use OpenAI when Groq is selected without a key",async()=>{
  vi.stubEnv("AI_PROVIDER","groq");vi.stubEnv("GROQ_API_KEY","");
  const provider=vi.fn();vi.stubGlobal("fetch",provider);
  expect((await post({question:"Explain my attendance"})).status).toBe(503);
  expect(provider).not.toHaveBeenCalled();
});
it("does not save interrupted provider output", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('data: {"type":"response.output_text.delta","delta":"partial"}\n\n')));
  const response = await post({ question: "Help" });
  expect(await response.text()).toContain('"type":"error"'); expect(values).not.toHaveBeenCalled();
});
it("clears only the authenticated conversation", async () => {
  const response = await nativeFetch(url + "/api/assistant/clear", { method: "POST" });
  expect(response.status).toBe(200); expect(new PgDialect().sqlToQuery(where.mock.calls[0][0]).params).toEqual(["owner-A", "student"]);
});
it("includes opted-in academic data without the profile name or student ID", async () => {
  queryResults = [[], [{ period: "current", data: {
    fullName: "Private Name", studentId: "AIU00000001", studentAdvisor: "Private Advisor", intakeYear: "2025/2026 October", semester: "Semester 2",
    school: "School of Computing and Informatics", programme: "Bachelor in Data Science (Honours)",
    courseAttendance: [{ courseCode: "TST2001", courseName: "Statistics", attendancePercentage: 75 }], gpa: null, cgpa: null,
  } }]];
  const provider = vi.fn().mockResolvedValue(new Response('data: {"type":"response.output_text.delta","delta":"Review attendance."}\n\ndata: {"type":"response.completed"}\n\n'));
  vi.stubGlobal("fetch", provider);
  await (await post({ question: "My attendance?", includeRecords: true })).text();
  const payload = JSON.parse(provider.mock.calls[0][1].body);
  expect(payload.input[0].content).toContain("Statistics");
  expect(payload.input[0].content).not.toContain("Private Name");
  expect(payload.input[0].content).not.toContain("AIU00000001");
});
it("sends an advisor only aggregate counts scoped to their assignment", async () => {
  queryResults = [[], [{ assignedStudents: 10 }], []];
  const provider = vi.fn().mockResolvedValue(new Response('data: {"type":"response.output_text.delta","delta":"Ten assigned students."}\n\ndata: {"type":"response.completed"}\n\n'));
  vi.stubGlobal("fetch", provider);
  await (await post({ question: "My roster?", includeRecords: true }, "advisor")).text();
  expect(JSON.parse(provider.mock.calls[0][1].body).input[0].content).toContain('"assignedStudents":10');
  expect(new PgDialect().sqlToQuery(where.mock.calls[1][0]).params).toContain("ADV1");
});
