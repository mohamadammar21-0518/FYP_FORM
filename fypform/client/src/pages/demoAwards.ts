import {cfgsStudent} from "@shared/cfgs";
import type { AchievementEvidence } from "@shared/achievements";
import { achievementCategories } from "@shared/achievements";
import type { GalleryAchievement } from "./AchievementGallery";
const samples = [
  [
    "Data Storytelling",
    "Analytics Studio",
    "Built a dashboard to explain trends in a student survey.",
    0,
    "#343478",
  ],
  [
    "Green Campus Challenge",
    "Eco Collective",
    "Organised a recycling station and recorded waste collected.",
    4,
    "#00645c",
  ],
  [
    "Innovation Sprint",
    "Student Makers",
    "Presented a team prototype for accessible campus navigation.",
    1,
    "#963f27",
  ],
  [
    "Peer Learning Mentor",
    "Learning Circle",
    "Led weekly revision sessions for foundation students.",
    3,
    "#194e80",
  ],
  [
    "Student Leadership",
    "Campus Forum",
    "Coordinated a student panel and facilitated group discussions.",
    2,
    "#68305b",
  ],
] as const;
export type PracticeAward = GalleryAchievement & { file?: AchievementEvidence };
export function demoAwards(number: number): PracticeAward[] {
  return samples.map((_, i) => {
    const index = (i + number - 1) % samples.length;
    const [title, issuer, contribution, category, color] = samples[index];
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 800;
    const g = canvas.getContext("2d")!;
    g.fillStyle = "#fffaf0";
    g.fillRect(0, 0, 1200, 800);
    g.strokeStyle = color;
    g.lineWidth = 13;
    g.strokeRect(23, 23, 1154, 754);
    g.strokeStyle = "#bf904a";
    g.lineWidth = 2;
    g.strokeRect(45, 45, 1110, 710);
    for (const [x, y] of [
      [52, 52],
      [1148, 52],
      [52, 748],
      [1148, 748],
    ]) {
      g.save();
      g.translate(x, y);
      g.scale(x > 600 ? -1 : 1, y > 400 ? -1 : 1);
      for (let k = 0; k < 23; k++) {
        g.beginPath();
        g.moveTo(0, 12 * k);
        g.quadraticCurveTo(30, 30, 264 - k * 12, 0);
        g.stroke();
      }
      g.restore();
    }
    const line = (s: string, y: number, font: string, ink:string = color) => {
      g.textAlign = "center";
      g.fillStyle = ink;
      g.font = font;
      g.fillText(s, 600, y, 980);
    };
    line(
      "S A M P L E    /    S T U D E N T    P O R T F O L I O",
      118,
      "bold 22px Arial"
    );
    line("Certificate of Achievement", 237, "bold 73px Georgia");
    line("Presented to", 310, "italic 32px Georgia", "#886027");
    line(
      cfgsStudent(number).name,
      398,
      "56px Georgia"
    );
    line(title, 484, "bold 43px Arial");
    line(
      issuer + "   ·   " + 2026 + "   ·   Sample " + (index + 1),
      541,
      "26px Arial"
    );
    g.translate(600, 638);
    g.fillStyle = color;
    g.beginPath();
    for (let j = 0; j < 48; j++) {
      const t = (j * Math.PI) / 24,
        r = j % 2 ? 59 : 68;
      g.lineTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    g.fill();
    g.beginPath();
    g.arc(0, 0, 49, 0, 2 * Math.PI);
    g.stroke();
    g.translate(-600, -638);
    line("★", 654, "46px Georgia", "#ffe0a4");
    line("DEMO ONLY   •   NO OFFICIAL CREDENTIAL", 738, "bold 20px Arial");
    return {
      id: -(index + 1),
      title,
      issuer,
      contribution,
      category: achievementCategories[category],
      date: "2026-0" + (index + 1) + "-12",
      shared: false,
      hasEvidence: true,
      file: {
        kind: "Certificate",
        mime: "image/png",
        data: canvas.toDataURL().split(",")[1],
      },
    };
  });
}
