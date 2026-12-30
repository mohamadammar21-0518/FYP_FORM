import {AttendanceDesk,initialAttendanceTab} from "./AttendanceDesk";
import {ProgressDesk} from "./ProgressDesk";
import {WeeklyOutlook} from "./WeeklyOutlook";
import {Sections,WeeklyGrid} from "./StudentTools";
import {ForecastExplanation} from "./ForecastExplanation";
import {warning} from "./AttendanceSimulation";
import { AttendancePlanner } from "./AttendancePlanner";
import { AttendanceSimulation } from "./AttendanceSimulation";
import { useState,useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { Activity, ArrowRight, ArrowUpRight, BookOpen, ChartNoAxesCombined, Check, CheckCircle2, CircleX, ClipboardList, FilePenLine, GraduationCap, Info, LoaderCircle, MessageCircle, Microscope, Sparkles, TriangleAlert, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import type { SupportInsight } from "@shared/progress";
import "./progress-support.css";

// ─── Shared helpers ────────────────────────────────────────────────────────

function Toast({ message, type, onClose }: {
  message: string;
  type: "success" | "error" | "info";
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const cfg = {
    success: { bg: "#d1fae5", border: "#10b981", text: "#065f46", icon: CheckCircle2 },
    error:   { bg: "#fee2e2", border: "#ef4444", text: "#991b1b", icon: CircleX },
    info:    { bg: "#dbeafe", border: "#3b82f6", text: "#1e40af", icon: Info },
  }[type];
  const StatusIcon = cfg.icon;
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: -16, x: 16 }}
      animate={{ opacity: 1, y: 0, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      style={{
        position: "fixed", top: 20, right: 20, zIndex: 10000,
        background: cfg.bg, border: `2px solid ${cfg.border}`,
        borderRadius: 10, padding: "14px 18px", maxWidth: 380,
        boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
        display: "flex", alignItems: "center", gap: 12, color: cfg.text,
      }}
    >
      <StatusIcon size={20} aria-hidden="true" />
      <span style={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{message}</span>
      <button aria-label="Dismiss notification" onClick={onClose} style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: cfg.text, opacity: 0.6, padding: "0 2px" }}><X size={18} /></button>
    </motion.div>
  );
}

// ─── Review-guide insights ─────────────────────────────────────────────────

function Insights({ items }: { items: SupportInsight[] }) {
  if (!items.length) {
    return (
      <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 12, padding: "16px 20px", display: "flex", gap: 12, alignItems: "flex-start" }}>
        <CheckCircle2 size={20} aria-hidden="true" />
        <div>
          <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 700, color: "#15803d" }}>No review concerns found</p>
          <p style={{ margin: 0, fontSize: 13, color: "#166534" }}>These guides found nothing to flag. You can still reach out to your advisor at any time.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="progress-grid">
      {items.map(item => (
        <article key={item.id} className="progress-insight" style={{ borderRadius: 12 }}>
          <small style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: item.kind === "information" ? "#2563eb" : "#d97706" }}>
            {item.kind === "information" ? "Record reminder" : "Support suggestion"}
          </small>
          <h3 style={{ margin: "6px 0 8px", fontSize: 15 }}>{item.title}</h3>
          <p style={{ margin: "0 0 8px", fontSize: 13, color: "#4b5563" }}>{item.evidence}</p>
          <p style={{ margin: 0, fontSize: 13 }}><strong>Next step:</strong> {item.action}</p>
        </article>
      ))}
    </div>
  );
}

// ─── Prediction panel ──────────────────────────────────────────────────────

function HelpDialog({ error, onClose, canOpenResults }: { error: Error | null; onClose: () => void; canOpenResults: boolean }) {
  const msg = error?.message ?? "";
  const isSemester = msg.includes("Semester 1 to Semester 2");
  const isNoResults = msg.includes("complete, reviewed Semester 1 result");
  const isGrade = msg.includes("pass/fail clarification");

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 20 }}
      onClick={onClose}
    >
      <div style={{ background: "white", borderRadius: 14, padding: "32px 28px", maxWidth: 560, width: "100%", boxShadow: "0 24px 64px rgba(0,0,0,0.2)" }} onClick={e => e.stopPropagation()}>
        <h3 style={{ margin: "0 0 16px", fontSize: 20, color: "#176b63" }}>
          {isSemester && <><BookOpen size={20} aria-hidden="true" /> Semester requirement</>}
          {isNoResults && <><ClipboardList size={20} aria-hidden="true" /> Missing Semester 1 results</>}
          {isGrade && <><FilePenLine size={20} aria-hidden="true" /> Grade clarification needed</>}
          {!isSemester && !isNoResults && !isGrade && "Unable to generate prediction"}
        </h3>

        {isSemester && (
          <div style={{ lineHeight: 1.6, fontSize: 14, color: "#374151" }}>
            <p style={{ marginBottom: 12 }}>This model only runs when your active semester is saved as <strong>Semester 2</strong>.</p>
            <div style={{ background: "#f0f9ff", borderLeft: "4px solid #0ea5e9", borderRadius: 8, padding: 16 }}>
              Keep your actual current semester in your profile. This model cannot estimate later semesters.<br /><br />
              If your profile contains an error, correct it using <strong>Edit current semester</strong>. Otherwise use your progress charts and advisor support until a suitable model is available.
            </div>
          </div>
        )}

        {isNoResults && (
          <div style={{ lineHeight: 1.6, fontSize: 14, color: "#374151" }}>
            <p style={{ marginBottom: 12 }}>The model needs your complete Semester 1 performance to generate an estimate.</p>
            <div style={{ background: "#f0f9ff", borderLeft: "4px solid #0ea5e9", borderRadius: 8, padding: 16 }}>
              <strong>How to fix:</strong><br />
              1. Go to the <strong>Results</strong> page.<br />
              2. Upload your Semester 1 result sheet (PDF or manual entry).<br />
              3. Confirm all courses and grades are listed, then return here.
            </div>
          </div>
        )}

        {isGrade && (
          <div style={{ lineHeight: 1.6, fontSize: 14, color: "#374151" }}>
            <p style={{ marginBottom: 12 }}>Some grades are ambiguous — the model needs clear pass or fail outcomes.</p>
            <div style={{ background: "#f0f9ff", borderLeft: "4px solid #0ea5e9", borderRadius: 8, padding: 16 }}>
              <strong>Supported mappings:</strong> A variants, B variants, C, C+, P/PASS → pass · F, F*, FAIL → unsuccessful.<br />
              Check your Semester 1 results and ask your advisor if any grade is unclear.
            </div>
          </div>
        )}

        {!isSemester && !isNoResults && !isGrade && (
          <div style={{ background: "#fef2f2", borderLeft: "4px solid #dc2626", borderRadius: 8, padding: 16, fontSize: 14, color: "#7f1d1d" }}>
            {msg || "An unexpected error occurred. Please try again."}
          </div>
        )}

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 24 }}>
          {isNoResults && canOpenResults && (
            <a href="#previous-results" onClick={onClose} style={{ padding: "10px 20px", background: "#176b63", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14, fontWeight: 600 }}>
              Go to Results
            </a>
          )}
          <button onClick={onClose} style={{ padding: "10px 20px", background: "#f1f5f9", color: "#374151", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14, fontWeight: 600 }}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function PredictionPanel({ client, studentId }: {
  client?: ReturnType<typeof trpc.createClient>;
  studentId?: string;
}) {
  const utils = trpc.useUtils();
  const reduced = useReducedMotion();
  const [confirmed, setConfirmed] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);

  const prediction = useMutation({
    mutationFn: () =>
      studentId
        ? utils.client.progress.predictAssigned.mutate({ studentId, confirmedComplete: true })
        : client!.progress.predictMine.mutate({ confirmedComplete: true }),
    onSuccess: data => {
      if (data && data.probability !== null) {
        setToast({ message: "Estimate generated.", type: "success" });
      } else {
        setToast({ message: data?.message ?? "Estimate unavailable. Review your saved records.", type: "info" });
      }
      setTimeout(() => setToast(null), 4000);
    },
    onError: () => {
      setShowHelp(true);
      setToast({ message: "Could not generate estimate — see help for details.", type: "error" });
      setTimeout(() => setToast(null), 5000);
    },
  });

  const value = prediction.data;

  return (
    <section className="progress-history" aria-label="Completion outlook">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      {showHelp && <HelpDialog error={prediction.error ?? (value?.message ? new Error(value.message) : null)} canOpenResults={!studentId} onClose={() => setShowHelp(false)} />}

      {/* Panel header */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 14, marginBottom: 20 }}>
        <div style={{ width: 44, height: 44, background: "linear-gradient(135deg,#176b63,#0d9488)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", color: "white", flexShrink: 0 }}><GraduationCap size={24} aria-hidden="true" /></div>
        <div>
          <h3 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700, color: "#111827" }}>Completion outlook</h3>
          <p style={{ margin: 0, fontSize: 13, color: "#6b7280", lineHeight: 1.5 }}>
            Trained on real UCI university records · Not validated for AIU academic decisions.
          </p>
        </div>
      </div>

      <details className="real-model-description"><summary>Prediction details</summary><p>The likelihood of completing fewer units than enrolled in Semester 2, using Semester 1 course count and the fraction passed.</p><p>Weekly attendance and GPA are excluded. Incomplete units can include withdrawal or non-completion. This does not predict final grades or dropout.</p><a href="https://doi.org/10.24432/C5MC89" target="_blank" rel="noreferrer">Real UCI dataset · CC BY 4.0 · Attribution</a><small>2,546 training records · 849 validation · 849 test. External test ROC-AUC 0.854; precision 97.6%, recall 45.0% at the selected 93.6% threshold. Not validated for AIU.</small></details>
      {/* Unavailable banner */}
      {value?.probability === null && value?.message && (
        <div style={{ background: "#fef3c7", border: "1px solid #fbbf24", borderRadius: 10, padding: "14px 16px", marginBottom: 16, display: "flex", gap: 12, alignItems: "flex-start" }}>
          <span style={{ fontSize: 18, flexShrink: 0 }}>ℹ️</span>
          <div style={{ flex: 1 }}>
            <p style={{ margin: "0 0 6px", fontWeight: 600, fontSize: 14, color: "#92400e" }}>Estimate not available</p>
            <p style={{ margin: "0 0 10px", fontSize: 13, color: "#78350f" }}>{value.message}</p>
            <button onClick={() => setShowHelp(true)} style={{ fontSize: 13, fontWeight: 600, color: "#176b63", background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline" }}>
              How do I fix this? <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Checklist */}
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: "16px 18px", marginBottom: 14 }}>
        <label style={{ display: "flex", alignItems: "flex-start", gap: 12, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={confirmed}
            onChange={e => setConfirmed(e.target.checked)}
            style={{ marginTop: 3, width: 16, height: 16, accentColor: "#176b63", flexShrink: 0 }}
          />
          <span style={{ fontSize: 14, color: "#374151", lineHeight: 1.5 }}>
            My Semester 1 record is complete.
          </span>
        </label>
        {confirmed && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10, marginLeft: 28 }}>
            <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 18, height: 18, background: "#10b981", borderRadius: "50%", color: "white" }}><Check size={13} aria-hidden="true" /></span>
            <span style={{ fontSize: 13, color: "#10b981", fontWeight: 600 }}>Ready</span>
          </div>
        )}
      </div>

      {/* Run button */}
      <button
        disabled={!confirmed || prediction.isPending}
        onClick={() => prediction.mutate()}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
          padding: "13px 24px", marginBottom: 16,
          background: confirmed ? "linear-gradient(135deg,#176b63,#0d9488)" : "#cbd5e1",
          color: "white", border: "none", borderRadius: 10,
          fontSize: 15, fontWeight: 600,
          cursor: confirmed && !prediction.isPending ? "pointer" : "not-allowed",
          boxShadow: confirmed ? "0 2px 8px rgba(23,107,99,0.3)" : "none",
          transition: "all 0.2s",
        }}
      >
        {prediction.isPending ? (
          <>
            <LoaderCircle size={16} className="portal-icon-spin" aria-hidden="true" />
            Calculating estimate…
          </>
        ) : (
          <><Microscope size={18} aria-hidden="true" /> Run estimate</>
        )}
      </button>

      {/* Error */}
      {prediction.error && (
        <div style={{ background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10 }}>
          <TriangleAlert size={18} aria-hidden="true" />
          <span style={{ fontSize: 13, color: "#dc2626", flex: 1 }}>{prediction.error.message}</span>
          <button onClick={() => setShowHelp(true)} style={{ fontSize: 13, color: "#176b63", background: "none", border: "none", cursor: "pointer", textDecoration: "underline", flexShrink: 0, fontWeight: 600 }}>Help</button>
        </div>
      )}

      {/* Result cards */}
      {value && value.probability !== null && (() => {
        const pct = Math.round(value.probability * 100);
        const isHigh = value.review;
        const accent      = isHigh ? "#dc2626" : "#10b981";
        const accentLight = isHigh ? "#fef2f2" : "#f0fdf4";
        const accentBorder = isHigh ? "#fca5a5" : "#86efac";
        const sweep = value.probability * 180;
        const needleX = 80 + 70 * Math.cos(Math.PI - (sweep * Math.PI / 180));
        const needleY = 80 - 70 * Math.sin(sweep * Math.PI / 180);

        return (
          <motion.div
            role="status"
            initial={reduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            style={{ display: "flex", flexDirection: "column", gap: 14 }}
          >
            {/* ── Gauge card ── */}
            <div style={{ background: "white", border: `1px solid ${accentBorder}`, borderRadius: 16, padding: "28px 24px 22px", textAlign: "center", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
              <div style={{ position: "relative", width: 160, height: 90, margin: "0 auto 18px" }}>
                <svg width="160" height="90" viewBox="0 0 160 84" style={{ overflow: "visible" }}>
                  {/* labels */}
                  <text x="6"  y="96" fontSize="10" fill="#9ca3af" textAnchor="middle">Low</text>
                  <text x="80" y="8"  fontSize="10" fill="#9ca3af" textAnchor="middle">Medium</text>
                  <text x="154" y="96" fontSize="10" fill="#9ca3af" textAnchor="middle">High</text>
                  {/* track */}
                  <path d="M 10 80 A 70 70 0 0 1 150 80" fill="none" stroke="#f1f5f9" strokeWidth="14" strokeLinecap="round" />
                  {/* colour zones */}
                  <path d="M 10 80 A 70 70 0 0 1 80 10"  fill="none" stroke="#bbf7d0" strokeWidth="14" strokeLinecap="round" />
                  <path d="M 80 10 A 70 70 0 0 1 127 27" fill="none" stroke="#fde68a" strokeWidth="14" strokeLinecap="round" />
                  <path d="M 127 27 A 70 70 0 0 1 150 80" fill="none" stroke="#fca5a5" strokeWidth="14" strokeLinecap="round" />
                  {/* fill */}
                  <path
                    d="M 10 80 A 70 70 0 0 1 150 80"
                    fill="none" stroke={accent} strokeWidth="6" strokeLinecap="round"
                    strokeDasharray={`${sweep * (220 / 180)} 220`}
                  />
                  {/* needle */}
                  <circle cx={needleX} cy={needleY} r="8" fill={accent} stroke="white" strokeWidth="2.5" />
                </svg>
                <div style={{ position: "absolute", bottom: 0, left: "50%", transform: "translateX(-50%)", textAlign: "center" }}>
                  <div style={{ fontSize: 34, fontWeight: 800, color: accent, lineHeight: 1 }}>{pct}%</div>
                  <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 2, fontWeight: 500 }}>risk estimate</div>
                </div>
              </div>

              {/* badge */}
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: accentLight, border: `1px solid ${accentBorder}`, borderRadius: 999, padding: "8px 18px", marginBottom: 12 }}>
                {isHigh ? <TriangleAlert size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
                <span style={{ fontSize: 14, fontWeight: 700, color: accent }}>{isHigh ? "Above research threshold" : "Below research threshold"}</span>
              </div>

              <p style={{ margin: "0 auto", fontSize: 13, color: "#6b7280", lineHeight: 1.5, maxWidth: 320 }}>
                {value.message}
              </p>
              <p style={{ margin: "12px auto 0", fontSize: 13, color: "#6b7280", lineHeight: 1.5, maxWidth: 320 }}>
                {isHigh
                  ? "The model suggests discussing this record with your advisor. No automatic alert or flag was sent."
                  : "Your Semester 1 record is below the review threshold. Support is still available whenever you need it."}
              </p>
            </div>

            {/* ── Evidence card ── */}
            <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 14, padding: "18px 20px", boxShadow: "0 1px 6px rgba(0,0,0,0.04)" }}>
              <p style={{ margin: "0 0 14px", fontSize: 12, fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.06em" }}>What the model used</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {value.evidence.map((e, i) => {
                  const EvidenceIcon = [BookOpen, ChartNoAxesCombined, Activity, Sparkles][i] ?? Info;
                  return (
                  <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                    <EvidenceIcon size={18} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                    <span style={{ fontSize: 14, color: "#4b5563", lineHeight: 1.5 }}>{e}</span>
                  </div>
                  );
                })}
              </div>
            </div>

            {/* ── Next step CTA ── */}
            <div style={{
              background: isHigh ? "#fffbeb" : "#f0fdf4",
              border: `1px solid ${isHigh ? "#fde68a" : "#bbf7d0"}`,
              borderRadius: 12, padding: "16px 18px",
              display: "flex", alignItems: "flex-start", gap: 14,
            }}>
              {isHigh ? <ClipboardList size={24} aria-hidden="true" /> : <MessageCircle size={24} aria-hidden="true" />}
              <div>
                <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 700, color: isHigh ? "#92400e" : "#15803d" }}>
                  {isHigh ? "Recommended next step" : "Keep in touch"}
                </p>
                <p style={{ margin: 0, fontSize: 13, color: isHigh ? "#78350f" : "#166534", lineHeight: 1.5 }}>
                  {isHigh
                    ? "Review outstanding course requirements and agree a study plan with your advisor. Use the support request below to start the conversation."
                    : "Your Semester 1 performance looks strong. Use the support request below to share any concerns or plan ahead with your advisor."}
                </p>
              </div>
            </div>

            {/* ── Model details (collapsed) ── */}
            <details style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10 }}>
              <summary style={{ padding: "12px 16px", fontSize: 13, fontWeight: 600, color: "#6b7280", cursor: "pointer", display: "flex", alignItems: "center", gap: 8, listStyle: "none" }}>
                <Microscope size={18} aria-hidden="true" /> Model details · <span style={{ fontWeight: 400 }}>{value.version}</span>
              </summary>
              <div style={{ padding: "0 16px 16px", borderTop: "1px solid #e2e8f0" }}>
                {value.metrics && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginTop: 14 }}>
                    {[
                      { label: "ROC-AUC",   val: value.metrics.roc_auc.toFixed(3) },
                      { label: "Precision",  val: (value.metrics.precision * 100).toFixed(1) + "%" },
                      { label: "Recall",     val: (value.metrics.recall * 100).toFixed(1) + "%" },
                    ].map(m => (
                      <div key={m.label} style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 8, padding: "10px 8px", textAlign: "center" }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: "#176b63" }}>{m.val}</div>
                        <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>{m.label}</div>
                      </div>
                    ))}
                  </div>
                )}
                <p style={{ margin: "12px 0 0", fontSize: 12, color: "#9ca3af", lineHeight: 1.6 }}>
                  Missed cases remain possible. This estimate does not replace advisor judgment.
                  {"average_precision" in (value.metrics ?? {}) && (
                    <> <a href="https://doi.org/10.24432/C5MC89" target="_blank" rel="noreferrer" style={{ color: "#176b63" }}>UCI dataset <ArrowUpRight size={14} aria-hidden="true" /></a></>
                  )}
                </p>
              </div>
            </details>
          </motion.div>
        );
      })()}
    </section>
  );
}

// ─── Student progress view ─────────────────────────────────────────────────

export function StudentProgress({ client, accountId, revision, view="progress" }: {
  view?: "progress" | "attendance" | "advisor";
  client: ReturnType<typeof trpc.createClient>;
  accountId: string;
  revision: string;
}) {
  const reduced = useReducedMotion();
  const [notice, setNotice] = useState("");
  const [tab,setTab]=useState(initialAttendanceTab);
  useEffect(()=>{const sync=()=>setTab(initialAttendanceTab());window.addEventListener("hashchange",sync);return()=>window.removeEventListener("hashchange",sync)},[]);
  const query = useQuery({
    queryKey: ["manual-progress", accountId, revision],
    queryFn: () => client.progress.mine.query(),
    refetchInterval: 10000,
  });
  const save = useMutation({
    mutationFn: (input: Parameters<typeof client.progress.save.mutate>[0]) => client.progress.save.mutate(input),
    onSuccess: () => { setNotice("Update saved. Your weekly view has been refreshed."); void query.refetch(); },
  });
  const request = useMutation({
    mutationFn: (input: { message: string }) => client.progress.request.mutate(input),
    onSuccess: () => { setNotice("Request sent to your assigned advisor."); void query.refetch(); },
  });

  const data = query.data;

  if (!data) return (
    <section className="student-panel">
      <h2>Progress &amp; support</h2>
      {query.error
        ? <p role="alert">{query.error.message} <button onClick={() => void query.refetch()}>Try again</button></p>
        : <p role="status">Loading progress…</p>}
    </section>
  );

  const latest = data.latestSnapshot;

  return (
    <motion.section
      id="progress-support"
      className="student-panel progress-support"
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {view==="progress" && data.current && <ProgressDesk client={client} results={data.results} ai={data.aiAvailable} current={data.current} runs={data.runs??[]} history={data.weekly}
        baseline={<PredictionPanel key={data.revision} client={client} />} guidance={<Insights items={data.insights}/>}/>}
      {view==="progress" && !data.current && <p>Save your semester details to see progress.</p>}
      {view==="attendance" && <>
      {data.current&&<AttendanceDesk current={data.current} history={data.weekly} client={client} owner={accountId} tab={tab} change={setTab}/>}
      {tab==="Weekly reports" && <>
      {data.weekly[0]&&<ForecastExplanation key={data.revision+JSON.stringify(data.weekly[0])} week={data.weekly[0].week} figures={data.weekly[0].courses.flatMap((c,i)=>c.forecast==null?[]:["Course "+(i+1)+" actual "+c.attendance+"%, next week "+c.forecast.toFixed(1)+"%. "+warning(c)])}/> }
      </>}
      {tab==="Simulation" && <AttendanceSimulation client={client} accountId={accountId} />}

      </>}

      {view==="attendance" && tab==="Weekly reports" && <>
      <details className="progress-editor" style={{ marginTop: 8 }}>
        <summary>Log a week or correct a record</summary>
        {data.current ? (
          <form
            key={latest?.id ?? "first"}
            onSubmit={event => {
              event.preventDefault();
              const values = new FormData(event.currentTarget);
              setNotice("");
              const number = (name: string) => { const v = String(values.get(name) ?? "").trim(); return v === "" ? null : Number(v); };
              save.mutate({
                week: values.get("week") ? Number(values.get("week")) : undefined,
                date: String(values.get("date")),
                courses: data.current!.courseAttendance.map((c, i) => ({
                  code: c.courseCode,
                  credits: number(`credits-${i}`),
                  attendance: number(`attendance-${i}`),
                  repeat: values.get(`repeat-${i}`) === "on",
                })),
              });
            }}
          >
            <label>
              Reporting date
              <input
                name="date" type="date" required
                defaultValue={new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date())}
                max={new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date())}
              />
            </label>
            <label>Teaching week (optional)<input name="week" type="number" min="1" max="52" /></label><p>For weekly tracking enter attendance for that week only. Re-entering a week replaces its course figures in the weekly view. Leave unknown values blank.</p>
            {data.current.courseAttendance.map((course, index) => {
              const prior = latest?.data.courses.find(c => c.code === course.courseCode);
              return (
                <fieldset key={course.courseCode}>
                  <legend>{course.courseCode} · {course.courseName}</legend>
                  <div className="progress-inputs">
                    <label>Credits (optional)<input name={`credits-${index}`} type="number" min="0" max="30" step="0.5" defaultValue={prior?.credits ?? ""} /></label>
                    <label>Attendance % (optional)<input name={`attendance-${index}`} type="number" min="0" max="100" step="0.01" placeholder="Unknown" /></label>
                    <label><input name={`repeat-${index}`} type="checkbox" defaultChecked={prior?.repeat ?? false} /> Repeating this course</label>
                  </div>
                </fieldset>
              );
            })}
            <button disabled={save.isPending} type="submit">{save.isPending ? "Saving…" : "Save dated update"}</button>
          </form>
        ) : <p>Save your current-semester profile first.</p>}
      </details>

      {/* Dated history */}
      {data.snapshots.length>0&&<details className="pulse-history">
        <summary>Record history <span className="progress-count">{data.snapshots.length} saved</span></summary>
        <p style={{ fontSize: 13, color: "#6b7280" }}>Earlier entries are kept when a correction is saved.</p>
        {data.snapshots.map(s => (
          <article className="progress-history" key={s.id}>
            <strong>{s.data.date} · {s.semester}</strong>
            <p style={{ fontSize: 12, color: "#9ca3af" }}>Recorded {new Date(s.createdAt).toLocaleString()}</p>
            <ul>
              {s.data.courses.map(c => (
                <li key={c.code} style={{ fontSize: 13 }}>
                  {c.code}: {c.credits ?? "—"} credits · {c.attendance === null ? "Attendance not reported" : `${c.attendance}% attendance`}{c.repeat ? " · Repeat" : ""}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </details>}
      </>}
      {view==="advisor" && <>
      <details open className="pulse-contact" id="contact-advisor">
        <summary>Request an advisor check-in</summary>
        <form
          onSubmit={event => {
            event.preventDefault();
            setNotice("");
            const fields=new FormData(event.currentTarget); const slot=fields.get("slot");
            const message = [fields.get("topic"),slot && "Requested "+String(slot).replace("T"," ")+" MYT",fields.get("message")].filter(Boolean).join(" · ");
            request.mutate({ message });
          }}
        >
          <label>Preferred meeting time (optional, Malaysia time)<input name="slot" type="datetime-local"/></label><p>Proposed times require confirmation from your advisor.</p><label>Discussion topic<select name="topic"><option>Attendance recovery</option><option>Academic results</option><option>Course workload</option><option>Other support</option></select></label><label>
            What would you like help with?
            <textarea name="message" minLength={5} maxLength={1800} required placeholder="For example: I would like to discuss my course workload this semester." />
          </label>
          <p style={{ fontSize: 13, color: "#6b7280" }}>Your request is visible only to your assigned advisor.</p>
          <button disabled={request.isPending}>{request.isPending ? "Sending…" : "Send request"}</button>
        </form>
      </details>

      {/* Previous requests */}
      {data.requests.map(r => (
        <article className="progress-history" key={r.id}>
          <small style={{ textTransform: "capitalize" }}>{r.status.replaceAll("_", " ")} · {new Date(r.createdAt).toLocaleDateString()}</small>
          <p>{r.message}</p>
          {r.response && <p><strong>Advisor response:</strong> {r.response}</p>}
        </article>
      ))}

      </>}
      {notice && <p role="status" style={{ fontSize: 13, color: "#10b981", fontWeight: 600, margin: "8px 0 0" }}>{notice}</p>}
      {(save.error || request.error) && <p role="alert" style={{ color: "#dc2626", fontSize: 13 }}>{save.error?.message ?? request.error?.message}</p>}

      {view==="progress" &&
      <details style={{ marginTop: 4 }}>
        <summary style={{ fontSize: 13, color: "#9ca3af" }}>About the research estimate</summary>
        <p style={{ fontSize: 13, color: "#6b7280", lineHeight: 1.6 }}>
          The synthetic demonstration uses Semester 1 course count, pass rate and GPA (or CGPA), with a training-data attendance assumption when attendance is unavailable.
          If its required inputs or model are unavailable, the UCI public-data model uses only course count and pass rate. Each estimate identifies its source and inputs.
          It applies only when your current semester is Semester 2 and a complete Semester 1 result is saved.
          It is an external research experiment — not a validated AIU academic tool or official risk score.
        </p>
      </details>}
    </motion.section>
  );
}

// ─── Advisor progress view ────────────────────────────────────────────────

export function AdvisorProgress({ studentId, view }: { studentId: string; view?: "attendance" | "predictions" | "support" }) {
  const query = trpc.progress.advisorView.useQuery(studentId, { refetchInterval: 10000 });
  const reply = trpc.progress.respond.useMutation({ onSuccess: () => { void query.refetch(); } });

  if (!query.data) return (
    <section>
      <h2>Progress &amp; support</h2>
      <p role={query.error ? "alert" : "status"}>{query.error?.message ?? "Loading…"}</p>
    </section>
  );

  return (
    <section className="progress-support">
      <h2>Progress &amp; support</h2>
      <p style={{ fontSize: 14, color: "#6b7280" }}>Student-entered information. Review the evidence with the student before agreeing an action.</p>

      {(!view || view==="predictions") && <><WeeklyOutlook runs={query.data.runs??[]}/>
      <PredictionPanel key={studentId + query.data.revision} studentId={studentId} /></>}
      {(!view || view==="attendance") && <><WeeklyReports rows={query.data.weekly}/>
      <AttendancePlanner studentId={studentId} />
      <AttendanceSimulation studentId={studentId} /></>}
      {(!view || view==="support") && <>
      <Insights items={query.data.insights} />

      {!query.data.requests.length
        ? <p style={{ fontSize: 13, color: "#9ca3af" }}>No support requests yet.</p>
        : query.data.requests.map(r => (
          <form className="progress-history" key={r.id} onSubmit={event => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            reply.mutate({ studentId, id: r.id, status: String(values.get("status")) as "reviewed" | "action_agreed" | "resolved", response: String(values.get("response")) });
          }}>
            <p><strong>Student request:</strong> {r.message}</p>
            <p style={{ fontSize: 12, color: "#9ca3af", textTransform: "capitalize" }}>Status: {r.status.replaceAll("_", " ")}</p>
            <label>Shared response<textarea name="response" required maxLength={2000} defaultValue={r.response} /></label>
            <label>Update status
              <select name="status" defaultValue={r.status === "new" ? "reviewed" : r.status}>
                <option value="reviewed">Reviewed</option>
                <option value="action_agreed">Action agreed</option>
                <option value="resolved">Resolved</option>
              </select>
            </label>
            <button disabled={reply.isPending}>{reply.isPending ? "Saving…" : "Save response"}</button>
          </form>
        ))
      }

      {reply.error   && <p role="alert"  style={{ color: "#dc2626", fontSize: 13 }}>{reply.error.message}</p>}
      {reply.isSuccess && <p role="status" style={{ color: "#10b981", fontSize: 13 }}>Response saved and shared with the student.</p>}

      <details>
        <summary>Manual progress history</summary>
        {query.data.snapshots.map(s => (
          <article key={s.id}>
            <h3 style={{ fontSize: 14 }}>{s.data.date} · {s.semester}</h3>
            <ul>
              {s.data.courses.map(c => (
                <li key={c.code} style={{ fontSize: 13 }}>
                  {c.code}: {c.credits ?? "—"} credits · {c.attendance === null ? "Not reported" : `${c.attendance}%`}{c.repeat ? " · Repeat" : ""}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </details></>}
    </section>
  );
}

// ─── Advisor support queue ────────────────────────────────────────────────

export function AdvisorSupportQueue({ onSelect }: { onSelect: (id: string) => void }) {
  const queue    = trpc.progress.advisorQueue.useQuery(undefined, { refetchInterval: 60000 });
  const research = trpc.progress.researchReport.useQuery();
  const open     = queue.data?.filter(r => r.status !== "resolved") ?? [];

  return (
    <section className="progress-support">
      <h2>Student support inbox {queue.data && <span className="progress-count">{open.length} open</span>}</h2>
      <p style={{ fontSize: 14, color: "#6b7280" }}>Requests from your assigned students. Open a student record to reply and agree a follow-up action.</p>

      {queue.error   && <p role="alert"  style={{ color: "#dc2626" }}>{queue.error.message} <button onClick={() => void queue.refetch()}>Try again</button></p>}
      {queue.isPending && <p role="status" style={{ color: "#6b7280" }}>Loading requests…</p>}
      {queue.data && !open.length && (
        <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 10, padding: "14px 18px", display: "flex", gap: 12, alignItems: "center" }}>
          <CheckCircle2 size={20} aria-hidden="true" />
          <span style={{ fontSize: 14, color: "#15803d" }}>No open requests — inbox is clear.</span>
        </div>
      )}

      {open.map(r => (
        <article key={r.id} className="progress-history">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
            <div>
              <strong style={{ fontSize: 15 }}>{r.name}</strong>
              <p style={{ margin: "4px 0 8px", fontSize: 14, color: "#374151" }}>{r.message}</p>
              <small style={{ fontSize: 12, color: "#9ca3af", textTransform: "capitalize" }}>{r.status.replaceAll("_", " ")} · {new Date(r.createdAt).toLocaleDateString()}</small>
            </div>
            <button
              onClick={() => onSelect(r.studentId)}
              style={{ flexShrink: 0, padding: "8px 14px", background: "#176b63", color: "white", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }}
            >
              Review student
            </button>
          </div>
        </article>
      ))}

      <details style={{ marginTop: 8 }}>
        <summary>Prediction research demonstration</summary>
        <p style={{ fontSize: 13, color: "#6b7280" }}>Synthetic records only. Experimental test-set scores — not AIU performance. No student is scored by this experiment.</p>
        {research.data ? (
          <>
            <p style={{ fontSize: 13 }}>Selected using validation set: {research.data.selected.replaceAll("_", " ")}.</p>
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead><tr><th>Experiment</th><th>Precision</th><th>Recall</th><th>PR-AUC</th><th>Brier</th><th>Alerts</th></tr></thead>
                <tbody>
                  {research.data.rows.map(r => (
                    <tr key={r.name}>
                      <td>{r.name.replaceAll("_", " ")}</td>
                      <td>{r.precision.toFixed(3)}</td>
                      <td>{r.recall.toFixed(3)}</td>
                      <td>{r.pr_auc_average_precision?.toFixed(3) ?? "—"}</td>
                      <td>{r.brier_score?.toFixed(3) ?? "—"}</td>
                      <td>{r.alerts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: 12, color: "#9ca3af" }}>Precision: share of flagged cases with the outcome. Recall: share of outcome cases found. Brier score measures probability calibration; lower is better.</p>
          </>
        ) : <p style={{ fontSize: 13, color: "#9ca3af" }}>Demonstration report not available. See the project setup guide to generate it.</p>}
      </details>
    </section>
  );
}

function WeeklyReports({rows}:{rows:ReturnType<typeof import('@shared/progress').weeklyHistory>}){
 return <section className="weekly-view"><h3>Weekly attendance</h3><p>Next-week estimates average up to three consecutive weekly reports per course. A missing report breaks the streak.</p>
 {!rows.length&&<p>No weekly reports yet. Add a teaching week to a dated progress update.</p>}
 {rows[0]?.courses.filter(c=>c.streak>=2||c.forecastStreak>=2).map(c=><p key={c.code} role="alert">{c.code} · {warning(c)}. {c.streak>=3?'Priority review. ':''}Arrange an advisor meeting.</p>)}
 {rows.map(r=><details key={r.week} open={r===rows[0]}><summary>Week {r.week} · {r.date}</summary>{r.courses.map(c=><div key={c.code}>{c.code} · {c.attendance===null?'Unreported':<>{c.attendance}%<meter aria-label={c.code+' attendance'} min={0} max={100} value={c.attendance}/> · Next week {c.forecast?.toFixed(1)}%</>}</div>)}</details>)}
 </section>
}
