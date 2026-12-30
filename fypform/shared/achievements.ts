import { z } from "zod";

export const achievementCategories = [
  "Training & certifications",
  "Competitions & awards",
  "Leadership & campus involvement",
  "Volunteering & community service",
  "Sustainability",
  "Other achievements",
] as const;

export const achievementInput = z.object({
  category: z.enum(achievementCategories),
  title: z.string().trim().min(1).max(120),
  date: z.iso.date(),
  issuer: z.string().trim().max(120),
  contribution: z.string().trim().max(1000),
});

export const evidenceLimit = 2 * 1024 * 1024;
export const evidenceKind = z.enum(["Certificate", "Award letter", "Activity photo"]);
export const evidenceInput = z.object({
  kind: evidenceKind,
  mime: z.enum(["application/pdf", "image/jpeg", "image/png"]),
  data: z.string().min(1).max(Math.ceil(evidenceLimit / 3) * 4)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/),
});
export type AchievementEvidence = z.infer<typeof evidenceInput>;
