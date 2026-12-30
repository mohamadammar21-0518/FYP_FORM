import { useState } from "react";
import AchievementGallery, {
  type GalleryAchievement,
} from "./AchievementGallery";
import { downloadAchievementEvidence } from "@/lib/achievementEvidence";
function samplePdf() {
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  function obj(body: string) {
    offsets.push(pdf.length);
    pdf += offsets.length + " 0 obj\n" + body + "\nendobj\n";
  }
  obj("<< /Type /Catalog /Pages 2 0 R >>");
  obj("<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>");
  for (const n of [6, 7])
    obj(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 400] /Resources << /Font << /F 5 0 R >> >> /Contents " +
        n +
        " 0 R >>"
    );
  obj("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>");
  for (const title of ["Certificate of Completion", "Workshop details"]) {
    const stream =
      "0.7 0.53 0.25 RG 3 w 10 10 580 380 re S 1 w 18 18 564 364 re S 0.05 0.21 0.25 rg BT /F 15 Tf 195 310 Td (SAMPLE   /   LEARNING LAB) Tj /F 39 Tf -104 -85 Td (" +
      title +
      ") Tj /F 23 Tf 63 -60 Td (Data Visualisation Workshop) Tj /F 14 Tf 50 -75 Td (Fictional portfolio example) Tj ET";
    obj(
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream"
    );
  }
  const start = pdf.length;
  pdf +=
    "xref\n0 8\n0000000000 65535 f \n" +
    offsets.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("") +
    "trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n" +
    start +
    "\n%%EOF";
  return {
    kind: "Certificate",
    mime: "application/pdf",
    data: btoa(pdf),
  } as const;
}
const sample = samplePdf();
const examples: GalleryAchievement[] = [
  {
    id: 1,
    title: "A greener campus, together",
    category: "Sustainability",
    date: "2026-10-12",
    issuer: "Example student initiative",
    contribution:
      "Fictional example: helped coordinate a campus clean-up and shared recycling guidance.",
    hasEvidence: false,
    shared: false,
  },
  {
    id: 2,
    title: "Learning beyond the classroom",
    category: "Training & certifications",
    date: "2026-11-03",
    issuer: "Example learning programme",
    contribution:
      "Fictional example: completed an introductory data visualisation workshop.",
    hasEvidence: true,
    shared: false,
  },
  {
    id: 3,
    title: "Small actions. Shared impact.",
    category: "Volunteering & community service",
    date: "2026-11-15",
    issuer: "Example community group",
    contribution: "Fictional example: volunteered at a community event.",
    hasEvidence: false,
    shared: false,
  },
];
export default function GalleryPreview() {
  const [activeIndex, setActive] = useState(0);
  return (
    <main
      style={{
        maxWidth: 1400,
        margin: "auto",
        padding: "clamp(12px,3vw,40px)",
      }}
    >
      <p style={{ fontSize: 12, marginBottom: 16 }}>
        Design preview / Fictional examples only /{" "}
        <a href="/">Back to portal</a>
      </p>
      <h1 className="sr-only">Your achievement gallery</h1>
      <header className="student-immersive-header">
        <AchievementGallery
          items={examples}
          activeIndex={activeIndex}
          onSelect={setActive}
          sample={sample}
          onDownload={() => downloadAchievementEvidence(sample)}
        />
      </header>
      <section id="student-achievements">
        <h2>Beyond your coursework</h2>
        <p>
          In the signed-in student portal, these frames display your saved
          achievements.
        </p>
      </section>
    </main>
  );
}
