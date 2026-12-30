import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { normalizeEvidence } from "./evidence";

describe("evidence validation", () => {
  it("rejects a MIME disguised as an image", async () => {
    await expect(normalizeEvidence({ kind: "Certificate", mime: "image/png", data: Buffer.from("<script>alert(1)</script>").toString("base64") })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
  it("rejects a truncated image with a valid magic number", async () => {
    await expect(normalizeEvidence({ kind: "Certificate", mime: "image/png", data: Buffer.from("89504e470d0a1a0a", "hex").toString("base64") })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
  it("rejects PDFs as activity photos and truncated PDFs", async () => {
    const data = Buffer.from("%PDF-1.7\n%%EOF").toString("base64");
    await expect(normalizeEvidence({ kind: "Activity photo", mime: "application/pdf", data })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(normalizeEvidence({ kind: "Certificate", mime: "application/pdf", data: Buffer.from("%PDF-1.7").toString("base64") })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
  it("strips metadata from a valid image", async () => {
    const bytes = await sharp({ create: { width: 16, height: 16, channels: 3, background: "red" } }).jpeg().withMetadata().toBuffer();
    const cleaned = await normalizeEvidence({ kind: "Activity photo", mime: "image/jpeg", data: bytes.toString("base64") });
    const metadata = await sharp(Buffer.from(cleaned.data, "base64")).metadata();
    expect(metadata.width).toBe(16); expect(metadata.exif).toBeUndefined();
  });
  it("rejects dimensions beyond 4096", async () => {
    const bytes = await sharp({ create: { width: 4097, height: 1, channels: 3, background: "red" } }).png().toBuffer();
    await expect(normalizeEvidence({ kind: "Certificate", mime: "image/png", data: bytes.toString("base64") })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
  it("rejects oversized evidence before image decoding", async () => {
    await expect(normalizeEvidence({ kind: "Certificate", mime: "image/jpeg", data: Buffer.alloc(2 * 1024 * 1024 + 1).toString("base64") })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
