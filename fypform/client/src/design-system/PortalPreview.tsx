/**
 * AIU Student Portal — Design Preview
 * Route: /portal-preview
 * Shows the new shell + dashboard with realistic mock data.
 */
import { useState } from "react";
import { Construction } from "lucide-react";
import PortalShell, { type Area } from "./PortalShell";
import DashboardOverview from "./DashboardOverview";

/* ── Mock data ──────────────────────────────────────────────── */
const MOCK_COURSES = [
  { courseCode: "CS301",  courseName: "Data Structures & Algorithms",  credits: 3, attended: 22, total: 26 },
  { courseCode: "CS315",  courseName: "Database Systems",              credits: 3, attended: 19, total: 26 },
  { courseCode: "CS320",  courseName: "Software Engineering",          credits: 3, attended: 24, total: 26 },
  { courseCode: "MATH201",courseName: "Discrete Mathematics",          credits: 3, attended: 17, total: 26 },
  { courseCode: "CS330",  courseName: "Computer Networks",             credits: 3, attended: 14, total: 26 },
];

const MOCK_HISTORY = [
  { semester: "Semester 1", gpa: 3.20, cgpa: 3.20 },
  { semester: "Semester 2", gpa: 3.45, cgpa: 3.33 },
  { semester: "Semester 3", gpa: 3.10, cgpa: 3.25 },
  { semester: "Semester 4", gpa: 3.60, cgpa: 3.34 },
];

const MOCK_ACTIVITY = [
  { id: "1", kind: "advisor"     as const, title: "Advisor comment added", description: "Dr. Amir left a note on your progress report.", time: "2h ago" },
  { id: "2", kind: "result"      as const, title: "Semester 4 results saved", description: "GPA 3.60 · CGPA 3.34 recorded.", time: "3 days ago" },
  { id: "3", kind: "alert"       as const, title: "Attendance warning", description: "CS330 Computer Networks is below 70%.", time: "5 days ago" },
  { id: "4", kind: "achievement" as const, title: "Achievement added", description: "Dean's List Award — Semester 3 uploaded.", time: "1 week ago" },
  { id: "5", kind: "info"        as const, title: "Advisor follow-up", description: "Scheduled meeting on Monday 10:00 AM.", time: "1 week ago" },
];

/* ── Placeholder for other sections ────────────────────────── */
function Placeholder({ area }: { area: Area }) {
  const labels: Record<Area, string> = {
    overview: "Overview",
    academics: "Academics",
    attendance: "Attendance",
    support: "Progress & Insights",
    achievements: "Achievements",
    advisor: "My Advisor",
    settings: "Profile & Settings",
  };
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center",
      minHeight: 400, flexDirection: "column", gap: 12,
      color: "var(--sp-ink-400)", fontFamily: "var(--sp-font-sans)",
    }}>
      <Construction size={48} strokeWidth={1.5} aria-hidden="true" />
      <div style={{ fontSize: "var(--sp-text-lg)", fontWeight: 700, color: "var(--sp-ink-700)" }}>
        {labels[area]}
      </div>
      <div style={{ fontSize: "var(--sp-text-sm)", color: "var(--sp-ink-400)" }}>
        Coming next — built component by component.
      </div>
    </div>
  );
}

/* ── Preview entry ──────────────────────────────────────────── */
export default function PortalPreview() {
  const [area, setArea] = useState<Area>("overview");

  return (
    <PortalShell
      area={area}
      onArea={setArea}
      studentName="Ahmad Farid"
      studentId="AIU2021CS0042"
      programme="Bachelor of Computer Science"
      semester="Semester 5"
      notificationCount={2}
      onSignOut={() => alert("Sign out")}
    >
      {area === "overview" ? (
        <DashboardOverview
          studentName="Ahmad Farid"
          studentId="AIU2021CS0042"
          programme="Bachelor of Computer Science"
          semester="Semester 5"
          currentGpa={3.45}
          currentCgpa={3.34}
          creditsEarned={68}
          totalCreditsRequired={130}
          courses={MOCK_COURSES}
          semesterHistory={MOCK_HISTORY}
          recentActivity={MOCK_ACTIVITY}
          advisorName="Dr. Amir Hassan"
          advisorEmail="amir.hassan@aiu.edu.my"
          hasUnreadMessages={true}
          onNavigate={setArea}
          onEditSemester={() => setArea("academics")}
        />
      ) : (
        <Placeholder area={area} />
      )}
    </PortalShell>
  );
}
