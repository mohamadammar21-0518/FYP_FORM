import { trpc } from "@/lib/trpc";
import { motion, useReducedMotion } from "framer-motion";
import { ChartNoAxesCombined, RefreshCw } from "lucide-react";
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from "recharts";

// AIU brand colours
const TEAL   = "#08776d";
const BLUE   = "#4868a4";
const AMBER  = "#f39c12";
const RED    = "#e74c3c";
const GREEN  = "#27ae60";
const PURPLE = "#764ba2";
const SLATE  = "#64748b";

const PIE_COLORS = [GREEN, TEAL, BLUE, AMBER, PURPLE, RED, SLATE];

const FADE = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3 } };

function KPI({ label, value, sub, color }: { label: string; value: number | string; sub?: string; color?: string }) {
  return (
    <motion.div className="analytics-kpi" {...FADE} style={{
      background: "white",
      borderRadius: 12,
      padding: "20px 24px",
      boxShadow: "0 2px 8px rgba(0,0,0,.07)",
      borderTop: `4px solid ${color ?? TEAL}`,
      minWidth: 140,
    }}>
      <p style={{ margin: 0, fontSize: 13, color: SLATE, fontWeight: 500 }}>{label}</p>
      <p className="analytics-kpi-value" style={{ margin: "6px 0 0", fontSize: 32, fontWeight: 700, color: color ?? TEAL, lineHeight: 1 }}>{value}</p>
      {sub && <p style={{ margin: "4px 0 0", fontSize: 12, color: SLATE }}>{sub}</p>}
    </motion.div>
  );
}

function ChartCard({ title, children, height = 280 }: { title: string; children: React.ReactNode; height?: number }) {
  return (
    <motion.div className="analytics-chart-card" {...FADE} style={{
      background: "white",
      borderRadius: 12,
      padding: "20px 24px",
      boxShadow: "0 2px 8px rgba(0,0,0,.07)",
    }}>
      <p style={{ margin: "0 0 16px", fontWeight: 600, fontSize: 15, color: "#1e293b" }}>{title}</p>
      <div style={{ height }}>{children}</div>
    </motion.div>
  );
}

export default function Analytics() {
  const reduced = useReducedMotion();
  const { data, isLoading, error, refetch } = trpc.admin.analytics.useQuery(undefined, { retry: false });

  if (isLoading) return (
    <div style={{ padding: 32, color: SLATE }}>Loading analytics…</div>
  );
  if (error) return (
    <div style={{ padding: 32, color: RED }}>
      {error.message}
      <button onClick={() => void refetch()} style={{ marginLeft: 12 }}>Retry</button>
    </div>
  );
  if (!data) return null;

  const followUpData = [
    { name: "Open", value: data.totals.openFollowUps, color: AMBER },
    { name: "Completed", value: data.totals.completedFollowUps, color: GREEN },
  ];

  const sortedAdvisors = [...data.perAdvisor].sort((a, b) => b.students - a.students);

  return (
    <motion.div
      className="analytics-dashboard"
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{ padding: "24px 28px", display: "flex", flexDirection: "column", gap: 24 }}
    >
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#0f172a" }}>
            <ChartNoAxesCombined size={24} aria-hidden="true" /> Analytics dashboard
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 14, color: SLATE }}>
            Live data from your portal database · refreshes automatically
          </p>
        </div>
        <button
          onClick={() => void refetch()}
          style={{
            padding: "8px 16px",
            background: TEAL,
            color: "white",
            border: "none",
            borderRadius: 8,
            fontWeight: 500,
            cursor: "pointer",
            fontSize: 14,
          }}
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </button>
      </div>

      {/* KPI Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 16 }}>
        <KPI label="Total Students" value={data.totals.students} color={TEAL} sub="in roster" />
        <KPI label="Advisors" value={data.totals.advisors} color={BLUE} sub="assigned" />
        <KPI label="Meetings Logged" value={data.totals.meetings} color={PURPLE} />
        <KPI label="Open Follow-ups" value={data.totals.openFollowUps} color={AMBER} sub="need action" />
        <KPI label="Completed Follow-ups" value={data.totals.completedFollowUps} color={GREEN} />
      </div>

      {/* Row 2: GPA + Attendance */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <ChartCard title="GPA Distribution">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.gpaBuckets} margin={{ top: 4, right: 8, left: -16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="range" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => [v, "Students"]} />
              <Bar dataKey="count" name="Students" radius={[6, 6, 0, 0]}>
                {data.gpaBuckets.map((_, i) => (
                  <Cell key={i} fill={[RED, AMBER, BLUE, GREEN][i]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Attendance Rate Distribution">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.attBuckets} margin={{ top: 4, right: 8, left: -16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="range" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number, name: string, props: { payload?: { pct?: number } }) => [
                `${v} courses (${props.payload?.pct ?? 0}%)`,
                "Count",
              ]} />
              <Bar dataKey="count" name="Courses" radius={[6, 6, 0, 0]}>
                {data.attBuckets.map((_, i) => (
                  <Cell key={i} fill={[RED, AMBER, TEAL, GREEN][i]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 3: Submissions by semester + Follow-up status */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
        <ChartCard title="Attendance Submissions by Semester">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={[...data.bySemester].sort((a, b) => a.semester.localeCompare(b.semester))}
              margin={{ top: 4, right: 8, left: -16, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="semester" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => [v, "Submissions"]} />
              <Bar dataKey="count" name="Submissions" fill={BLUE} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Follow-up Status" height={280}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={followUpData}
                cx="50%"
                cy="45%"
                outerRadius={90}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}`}
                labelLine={false}
              >
                {followUpData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 4: Students per advisor */}
      <ChartCard title={`Students per Advisor (${data.totals.advisors} advisors)`} height={Math.max(260, sortedAdvisors.length * 36)}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={sortedAdvisors}
            margin={{ top: 4, right: 32, left: 56, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 12 }} />
            <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={80} />
            <Tooltip formatter={(v: number) => [v, "Students"]} />
            <Bar dataKey="students" name="Students" fill={TEAL} radius={[0, 6, 6, 0]}>
              {sortedAdvisors.map((_, i) => (
                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Footer */}
      <p style={{ fontSize: 12, color: SLATE, margin: 0, textAlign: "right" }}>
        Data sourced directly from your portal database. 
        Not a validated institutional report — for advisory and development use only.
      </p>
    </motion.div>
  );
}
