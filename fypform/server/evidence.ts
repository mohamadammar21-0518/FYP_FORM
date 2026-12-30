import sharp from "sharp";
import { TRPCError } from "@trpc/server";
import { evidenceInput, evidenceLimit, type AchievementEvidence } from "../shared/achievements";

export async function normalizeEvidence(value: AchievementEvidence): Promise<AchievementEvidence> {
  const parsed = evidenceInput.safeParse(value);
  const invalid = () => new TRPCError({ code: "BAD_REQUEST", message: "Use a valid PDF, PNG or JPEG up to 2 MB. Images must be within 4096 × 4096 pixels." });
  if (!parsed.success) throw invalid();
  const { data, mime, kind } = parsed.data;
  const bytes = Buffer.from(data, "base64");
  const signature = mime === "application/pdf" ? "255044462d" : mime === "image/png" ? "89504e470d0a1a0a" : "ffd8ff";
  if (bytes.length > evidenceLimit || bytes.toString("base64") !== data || !bytes.toString("hex", 0, 8).startsWith(signature)) throw invalid();
  if (mime === "application/pdf") {
    if (kind === "Activity photo" || !bytes.subarray(-1024).includes(Buffer.from("%%EOF"))) throw invalid();
    // Evidence PDFs are downloaded as attachments, never executed or embedded.
    return parsed.data;
  }
  try {
    const image = sharp(bytes, { limitInputPixels: 4096 * 4096, failOn: "warning" });
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || metadata.width > 4096 || metadata.height > 4096 || (metadata.pages ?? 1) !== 1) throw invalid();
    const clean = await image.rotate().toFormat(mime === "image/png" ? "png" : "jpeg").toBuffer();
    if (clean.length > evidenceLimit) throw invalid();
    return { kind, mime, data: clean.toString("base64") };
  } catch { throw invalid(); }
}
