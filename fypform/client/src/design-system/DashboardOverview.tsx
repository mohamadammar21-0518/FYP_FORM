/**
 * AIU Student Portal — Dashboard Overview
 * Stat cards · Attendance strip · CGPA chart · Activity · Quick actions
 */
import { motion } from "framer-motion";
import {
  BookOpen, CalendarCheck, ChartSpline, Award,
  MessagesSquare, ArrowRight, AlertTriangle,
  TrendingUp, FileUp, Bell, CheckCircle2, Info, Hand,
} from "lucide-react";
import type { Area } from "./PortalShell";
import "./tokens.css";
import "./base.css";
import "./dashboard.css";

/* ── Types ──────────────────────────────────────────────────── */
interface CourseAttendance {
  courseCode: string;
  courseName: string;
  credits: number;
  attended: number;
  total: number;
}

interface SemesterResult {
  semester: string;
  gpa: number;
  cgpa: number;
}

interface ActivityItem {
  id: string;
  kind: "advisor" | "result" | "achievement" | "alert" | "info";
  title: string;
  description: string;
  time: string;
}

export interface DashboardProps {
  studentName: string;
  studentId: string;
  programme: string;
  semester: string;           // e.g. "Semester 5"
  currentGpa?: number | null;
  currentCgpa?: number | null;
  creditsEarned?: number | null;
  totalCreditsRequired?: number | null;
  courses: CourseAttendance[];
  semesterHistory: SemesterResult[];
  recentActivity: ActivityItem[];
  advisorName?: string | null;
  advisorEmail?: string | null;
  hasUnreadMessages?: boolean;
  onNavigate: (area: Area) => void;
  onEditSemester: () => void;
}

/* ── Helpers ────────────────────────────────────────────────── */
function attendancePct(c: CourseAttendance) {
  if (!c.total) return null;
  return Math.round((c.attended / c.total) * 100);
}

function pctClass(pct: number | null) {
  if (pct == null) return "neutral";
  if (pct >= 80)   return "ok";
  if (pct >= 70)   return "warn";
  return "low";
}

function progressFillClass(pct: number | null) {
  if (pct == null) return "";
  if (pct >= 80)   return "";
  if (pct >= 70)   return "warning";
  return "danger";
}

const activityIconMap: Record<ActivityItem["kind"], { icon: React.ComponentType<{ size?: number }>, cls: string }> = {
  advisor:     { icon: MessagesSquare, cls: "sp-icon-bubble-blue" },
  result:      { icon: BookOpen,       cls: "sp-icon-bubble-green" },
  achievement: { icon: Award,          cls: "sp-icon-bubble-green" },
  alert:       { icon: AlertTriangle,  cls: "sp-icon-bubble-warn" },
  info:        { icon: Info,           cls: "sp-icon-bubble-blue" },
};

/* ── Stat card ──────────────────────────────────────────────── */
function StatCard({
  label, value, sub, icon: Icon, iconCls, delay = 0,
}: {
  label: string; value: string; sub?: string;
  icon: React.ComponentType<{ size?: number }>; iconCls: string; delay?: number;
}) {
  return (
    <motion.div
      className="sp-stat-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
    >
      <div className="sp-stat-card-icon-row">
        <div className={`sp-icon-bubble ${iconCls}`}><Icon size={18} /></div>
      </div>
      <div className="sp-stat-label">{label}</div>
      <div className="sp-stat-value">{value}</div>
      {sub && <div className="sp-text-xs sp-text-muted" style={{ marginTop: 2 }}>{sub}</div>}
    </motion.div>
  );
}

/* ── Attendance table ───────────────────────────────────────── */
function AttendanceTable({ courses, onNavigate }: { courses: CourseAttendance[]; onNavigate: (a: Area) => void }) {
  const lowCount = courses.filter(c => (attendancePct(c) ?? 100) < 80).length;

  return (
    <div className="sp-card">
      <div className="sp-card-header">
        <h3>Current Semester Attendance</h3>
        <button className="sp-btn sp-btn-ghost sp-btn-sm" onClick={() => onNavigate("attendance")}>
          View all <ArrowRight size={13} />
        </button>
      </div>

      {lowCount > 0 && (
        <div style={{ padding: "var(--sp-space-3) var(--sp-space-6) 0" }}>
          <div className="sp-alert sp-alert-warning">
            <AlertTriangle size={16} className="sp-alert-icon" />
            <div className="sp-alert-body">
              <strong>{lowCount} course{lowCount > 1 ? "s" : ""} below 80%</strong>
              Attendance may affect your eligibility to sit the exam.
            </div>
          </div>
        </div>
      )}

      <div style={{ overflowX: "auto" }}>
        <table className="sp-attendance-table">
          <thead>
            <tr>
              <th>Course</th>
              <th>Attendance</th>
              <th>Sessions</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {courses.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: "center", color: "var(--sp-ink-400)", padding: "var(--sp-space-10)" }}>
                  No courses added yet.{" "}
                  <button className="sp-btn sp-btn-ghost sp-btn-sm" style={{ display: "inline-flex" }}>
                    Set up your semester
                  </button>
                </td>
              </tr>
            ) : (
              courses.map(c => {
                const pct = attendancePct(c);
                return (
                  <tr key={c.courseCode}>
                    <td>
                      <div>
                        <span className="sp-course-code">{c.courseCode}</span>
                        <div style={{ marginTop: 4 }}>
                          <span className="sp-course-name">{c.courseName}</span>
                          <span className="sp-course-credits">{c.credits} credit{c.credits !== 1 ? "s" : ""}</span>
                        </div>
                      </div>
                    </td>
                    <td className="sp-attendance-bar-cell">
                      <div className="sp-attendance-bar-wrap">
                        <div className="sp-progress">
                          <div
                            className={`sp-progress-fill ${progressFillClass(pct)}`}
                            style={{ width: `${pct ?? 0}%` }}
                          />
                        </div>
                        <span className={`sp-attendance-pct ${pctClass(pct)}`}>
                          {pct != null ? `${pct}%` : "—"}
                        </span>
                      </div>
                    </td>
                    <td style={{ color: "var(--sp-ink-500)" }}>
                      {c.attended}/{c.total}
                    </td>
                    <td>
                      {pct == null ? (
                        <span className="sp-badge sp-badge-neutral">No data</span>
                      ) : pct >= 80 ? (
                        <span className="sp-badge sp-badge-green sp-badge-dot">On track</span>
                      ) : pct >= 70 ? (
                        <span className="sp-badge sp-badge-warning sp-badge-dot">At risk</span>
                      ) : (
                        <span className="sp-badge sp-badge-danger sp-badge-dot">Critical</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── CGPA chart ─────────────────────────────────────────────── */
function CgpaChart({ history }: { history: SemesterResult[] }) {
  const max = Math.max(4, ...history.map(h => h.cgpa));
  return (
    <div>
      <div className="sp-cgpa-row">
        {history.map((h, i) => (
          <div
            key={h.semester}
            className={`sp-cgpa-bar ${i === history.length - 1 ? "current" : ""}`}
            style={{ height: `${Math.round((h.cgpa / max) * 100)}%` }}
            title={`${h.semester} · CGPA ${h.cgpa.toFixed(2)}`}
          />
        ))}
      </div>
      <div className="sp-cgpa-labels">
        {history.map(h => (
          <span key={h.semester}>{h.semester.replace("Semester ", "S")}</span>
        ))}
      </div>
    </div>
  );
}

/* ── Activity feed ──────────────────────────────────────────── */
function ActivityFeed({ items }: { items: ActivityItem[] }) {
  if (items.length === 0) return (
    <div className="sp-empty" style={{ padding: "var(--sp-space-8)" }}>
      <CheckCircle2 size={28} className="sp-empty-icon" />
      <p>No recent activity.</p>
    </div>
  );
  return (
    <div className="sp-activity-feed">
      {items.map(item => {
        const { icon: Icon, cls } = activityIconMap[item.kind];
        return (
          <div className="sp-activity-item" key={item.id}>
            <div className={`sp-activity-icon sp-icon-bubble ${cls}`}><Icon size={15} /></div>
            <div className="sp-activity-body">
              <div className="sp-activity-title">{item.title}</div>
              <div className="sp-activity-desc">{item.description}</div>
            </div>
            <div className="sp-activity-time">{item.time}</div>
          </div>
        );
      })}
    </div>
  );
}

/* ── Quick actions ──────────────────────────────────────────── */
interface QuickAction {
  label: string; sub: string;
  icon: React.ComponentType<{ size?: number }>; iconCls: string;
  area?: Area; action?: () => void;
}

function QuickActions({ actions }: { actions: QuickAction[] }) {
  return (
    <div className="sp-quick-actions">
      {actions.map(({ label, sub, icon: Icon, iconCls, area, action }) => (
        <button
          key={label}
          className="sp-quick-action-card"
          onClick={action ?? (() => {})}
          aria-label={label}
        >
          <div className={`sp-icon-bubble ${iconCls}`}><Icon size={18} /></div>
          <div>
            <div className="sp-quick-action-label">{label}</div>
            <div className="sp-quick-action-sub">{sub}</div>
          </div>
          <ArrowRight size={15} className="sp-quick-action-arrow" />
        </button>
      ))}
    </div>
  );
}

/* ── Dashboard Overview (main export) ──────────────────────── */
export default function DashboardOverview({
  studentName, studentId, programme, semester,
  currentGpa, currentCgpa, creditsEarned, totalCreditsRequired,
  courses, semesterHistory, recentActivity,
  advisorName, advisorEmail, hasUnreadMessages,
  onNavigate, onEditSemester,
}: DashboardProps) {
  const firstName = studentName.split(" ")[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const creditsPct = creditsEarned != null && totalCreditsRequired
    ? Math.round((creditsEarned / totalCreditsRequired) * 100)
    : null;

  const quickActions: QuickAction[] = [
    {
      label: "Upload result sheet",
      sub: "Import a previous semester PDF",
      icon: FileUp,
      iconCls: "sp-icon-bubble-blue",
      action: () => onNavigate("academics"),
    },
    {
      label: "View progress insights",
      sub: "GPA trends and risk forecast",
      icon: ChartSpline,
      iconCls: "sp-icon-bubble-green",
      action: () => onNavigate("support"),
    },
    {
      label: "My achievements",
      sub: "Portfolio and 3D gallery",
      icon: Award,
      iconCls: "sp-icon-bubble-blue",
      action: () => onNavigate("achievements"),
    },
    {
      label: "Contact my advisor",
      sub: advisorName ?? "No advisor assigned",
      icon: MessagesSquare,
      iconCls: hasUnreadMessages ? "sp-icon-bubble-warn" : "sp-icon-bubble-green",
      action: () => onNavigate("advisor"),
    },
  ];

  return (
    <div>
      {/* ── Welcome banner ──────────────────────────────────── */}
      <motion.div
        className="sp-welcome-banner"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <div className="sp-welcome-text">
          <h1>{greeting}, {firstName} <Hand size={24} aria-hidden="true" /></h1>
          <p>{semester} · {programme}</p>
        </div>
        <div className="sp-welcome-actions">
          <button className="sp-welcome-btn sp-welcome-btn-primary" onClick={onEditSemester}>
            Edit semester
          </button>
          <button className="sp-welcome-btn sp-welcome-btn-ghost" onClick={() => onNavigate("support")}>
            View insights <ArrowRight size={14} />
          </button>
        </div>
      </motion.div>

      {/* ── Stat cards ────────────────────────────────────────── */}
      <div className="sp-stat-grid">
        <StatCard
          label="Current GPA"
          value={currentGpa != null ? currentGpa.toFixed(2) : "—"}
          sub="This semester"
          icon={TrendingUp}
          iconCls="sp-icon-bubble-blue"
          delay={0.05}
        />
        <StatCard
          label="CGPA"
          value={currentCgpa != null ? currentCgpa.toFixed(2) : "—"}
          sub="Cumulative"
          icon={ChartSpline}
          iconCls="sp-icon-bubble-green"
          delay={0.1}
        />
        <StatCard
          label="Credits Earned"
          value={creditsEarned != null ? String(creditsEarned) : "—"}
          sub={creditsPct != null ? `${creditsPct}% of ${totalCreditsRequired} required` : undefined}
          icon={BookOpen}
          iconCls="sp-icon-bubble-blue"
          delay={0.15}
        />
        <StatCard
          label="Courses This Semester"
          value={String(courses.length)}
          sub={`${courses.filter(c => (attendancePct(c) ?? 100) < 80).length} need attention`}
          icon={CalendarCheck}
          iconCls="sp-icon-bubble-green"
          delay={0.2}
        />
      </div>

      {/* ── Advisor banner ────────────────────────────────────── */}
      {advisorName && (
        <motion.div
          className="sp-advisor-card"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25 }}
        >
          <div className="sp-avatar sp-avatar-lg">
            {advisorName.split(" ").map(w => w[0]?.toUpperCase() ?? "").slice(0, 2).join("")}
          </div>
          <div className="sp-advisor-card-info">
            <strong>{advisorName}</strong>
            <span>Your assigned academic advisor{advisorEmail ? ` · ${advisorEmail}` : ""}</span>
          </div>
          <div className="sp-advisor-card-actions">
            {hasUnreadMessages && (
              <span className="sp-badge sp-badge-warning sp-badge-dot">New message</span>
            )}
            <button className="sp-btn sp-btn-secondary sp-btn-sm" onClick={() => onNavigate("advisor")}>
              <MessagesSquare size={13} /> View
            </button>
          </div>
        </motion.div>
      )}

      {/* ── Main two-column layout ─────────────────────────────── */}
      <div className="sp-dashboard-cols">
        {/* Left — attendance table */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          <AttendanceTable courses={courses} onNavigate={onNavigate} />
        </motion.div>

        {/* Right — CGPA chart + activity */}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-space-5)" }}>
          {semesterHistory.length > 0 && (
            <motion.div
              className="sp-card sp-card-body"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.35 }}
            >
              <div className="sp-section-heading">
                <h2>Academic Progress</h2>
                <button className="sp-btn sp-btn-ghost sp-btn-sm" onClick={() => onNavigate("academics")}>
                  Details <ArrowRight size={13} />
                </button>
              </div>
              <div style={{ display: "flex", gap: "var(--sp-space-6)", marginBottom: "var(--sp-space-3)" }}>
                <div>
                  <div className="sp-stat-label">Latest CGPA</div>
                  <div style={{ fontSize: "var(--sp-text-xl)", fontWeight: "var(--sp-weight-bold)", color: "var(--sp-ink-900)", letterSpacing: "-.04em", lineHeight: 1 }}>
                    {semesterHistory[semesterHistory.length - 1]?.cgpa.toFixed(2) ?? "—"}
                  </div>
                </div>
                <div>
                  <div className="sp-stat-label">Last GPA</div>
                  <div style={{ fontSize: "var(--sp-text-xl)", fontWeight: "var(--sp-weight-bold)", color: "var(--sp-ink-900)", letterSpacing: "-.04em", lineHeight: 1 }}>
                    {semesterHistory[semesterHistory.length - 1]?.gpa.toFixed(2) ?? "—"}
                  </div>
                </div>
              </div>
              <CgpaChart history={semesterHistory} />
            </motion.div>
          )}

          <motion.div
            className="sp-card"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            <div className="sp-card-header">
              <h3>Recent Activity</h3>
              <Bell size={15} style={{ color: "var(--sp-ink-400)" }} />
            </div>
            <ActivityFeed items={recentActivity} />
          </motion.div>
        </div>
      </div>

      {/* ── Quick actions ──────────────────────────────────────── */}
      <div className="sp-section-heading">
        <h2>Quick Actions</h2>
      </div>
      <QuickActions actions={quickActions} />
    </div>
  );
}
