import { expect, it } from "vitest";
import { readEvents } from "./assistantStream";
it("reads fragmented UTF-8 SSE with CRLF and comments", async () => {
  const bytes = new TextEncoder().encode(': ping\r\ndata: {"type":"delta","text":"✓"}\r\n\r\ndata: {"type":"done"}\n\ndata: [DONE]\n\n');
  const stream = new ReadableStream<Uint8Array>({ start(controller) { for (const byte of bytes) controller.enqueue(new Uint8Array([byte])); controller.close(); } });
  const events = []; for await (const event of readEvents(stream)) events.push(event);
  expect(events).toEqual([{ type: "delta", text: "✓" }, { type: "done" }]);
});
it("rejects malformed JSON rather than emitting untrusted fragments", async () => {
  const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new TextEncoder().encode("data: invalid\n\n")); controller.close(); } });
  await expect(async () => { for await (const _event of readEvents(stream)) { /* consume */ } }).rejects.toThrow();
});
