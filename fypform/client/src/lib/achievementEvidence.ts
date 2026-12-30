import type { AchievementEvidence } from "@shared/achievements";

export function downloadAchievementEvidence(evidence: AchievementEvidence) {
  const bytes = Uint8Array.from(atob(evidence.data), character => character.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: evidence.mime }));
  const extension = evidence.mime === "application/pdf" ? "pdf" : evidence.mime === "image/png" ? "png" : "jpg";
  const link = document.createElement("a");
  link.href = url;
  link.download = evidence.kind.toLowerCase().replaceAll(" ", "-") + "." + extension;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
