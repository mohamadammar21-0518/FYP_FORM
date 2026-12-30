import express from "express";
import { it, expect, vi } from "vitest";
import { installAssistant } from "./assistantRoutes";
import { readEvents } from "../shared/assistantStream";
const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("./clerkPortal", () => ({
  verifiedStudentSession: async () => ({ clerkUserId: "forecast-test" }),
}));
vi.mock("./db", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({ orderBy: () => ({ limit: async () => [] }) }),
      }),
    }),
    insert: () => ({ values: save }),
  }),
}));
it("handles offline AI and streams a completed forecast explanation to the signed-in student", async () => {
  const app = express();
  app.use(express.json());
  installAssistant(app);
  const server = app.listen(0, "127.0.0.1");
  try {
    vi.stubEnv("AI_PROVIDER","openai");
    await new Promise<void>(resolve => server.once("listening", resolve));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw Error();
    const local = fetch;
    const ask = (week=5) =>
      local(
        "http://127.0.0.1:" + addr.port + "/api/assistant/chat?role=student",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question:
              "Week 2 forecast 70%, two consecutive forecasts below 80%.",
            includeRecords: false,
            explanation: {kind:"academic",week,figures:["Week 5 risk 5.3%; two lower estimates cleared the review.","Attend 15 of 18 remaining classes to reach the 80% planning guide.",...Array.from({length:10},()=>"Additional attendance context for the selected week. ".repeat(5))]},
          }),
        }
      );
    vi.stubEnv("OPENAI_API_KEY", "");
    expect((await ask()).status).toBe(503);
    vi.stubEnv("OPENAI_API_KEY", "mock-only");
    vi.stubEnv("OPENAI_STUDENT_CHAT_MODEL", "mock");
    expect((await ask(53)).status).toBe(400);
    const provider = vi.fn(
      async () =>
        new Response(
          'data: {"type":"response.output_text.delta","delta":"Arrange a check-in."}\n\ndata: {"type":"response.completed"}\n\n'
        )
    );
    vi.stubGlobal("fetch", provider);
    const res = await ask();
    expect(res.status).toBe(200);
    const request=JSON.parse(provider.mock.calls[0]?.[1]?.body as string);
    expect(request.instructions).toContain("not an attendance percentage");
    expect(request.input).toHaveLength(2);
    expect(JSON.parse(request.input[0].content).sources).toEqual([]);
    const facts=JSON.parse(request.input[1].content);
    expect(facts.selectedWeek).toBe(5);
    expect(facts.figures).toContain("Attend 15 of 18 remaining classes to reach the 80% planning guide.");
    const events = [];
    for await (const evt of readEvents(res.body!)) events.push(evt);
    expect(events).toContainEqual({
      type: "delta",
      text: "Arrange a check-in.",
    });
    expect(events.at(-1)).toEqual({ type: "done" });
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: "forecast-test",
        answer: "Arrange a check-in.",
      })
    );
    provider.mockImplementationOnce(async()=>new Response(JSON.stringify({error:{code:"credit_balance_exhausted",type:"insufficient_quota"}}),{status:429,headers:{"Content-Type":"application/json"}}));
    const exhausted=await ask();
    expect(exhausted.status).toBe(503);
    expect((await exhausted.json()).code).toBe("AI_CREDITS_UNAVAILABLE");
  } finally {
    server.close();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
