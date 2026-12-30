/**
 * AIU Student Portal — Shell Layout
 * Top nav + collapsible sidebar + main content area
 */
import { useState, useCallback, useEffect, createContext, useContext } from "react";
import {
  LayoutDashboard, BookOpen, CalendarCheck, ChartSpline,
  Award, MessagesSquare, Settings, Menu, X, Bell,
  ChevronRight, LogOut, GraduationCap,
} from "lucide-react";
import "./tokens.css";
import "./base.css";
import "./portal-shell.css";

/* ── Shell context ─────────────────────────────────────────── */
interface ShellCtx {
  area: Area;
  setArea: (a: Area) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
}
const ShellContext = createContext<ShellCtx | null>(null);
export function useShell() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell must be used inside PortalShell");
  return ctx;
}

/* ── Nav definition ────────────────────────────────────────── */
export const NAV_AREAS = [
  { id: "overview",      label: "Overview",          icon: LayoutDashboard },
  { id: "academics",     label: "Academics",         icon: BookOpen },
  { id: "attendance",    label: "Attendance",        icon: CalendarCheck },
  { id: "support",       label: "Progress & Insights",icon: ChartSpline },
  { id: "achievements",  label: "Achievements",      icon: Award },
  { id: "advisor",       label: "My Advisor",        icon: MessagesSquare },
  { id: "settings",      label: "Profile & Settings",icon: Settings },
] as const;

export type Area = typeof NAV_AREAS[number]["id"];

/* ── Props ─────────────────────────────────────────────────── */
interface Props {
  area: Area;
  onArea: (a: Area) => void;
  studentName: string;
  studentId?: string;
  programme?: string;
  semester?: string;
  notificationCount?: number;
  onSignOut?: () => void;
  children: React.ReactNode;
}

/* ── Shell component ───────────────────────────────────────── */
export default function PortalShell({
  area,
  onArea,
  studentName,
  studentId,
  programme,
  semester,
  notificationCount = 0,
  onSignOut,
  children,
}: Props) {
  const [collapsed, setCollapsed]       = useState(false);
  const [mobileOpen, setMobileOpen]     = useState(false);
  const [isMobile, setIsMobile]         = useState(false);

  /* Detect mobile viewport */
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  /* Auto-collapse on tablet */
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1024px)");
    const update = () => { if (!isMobile) setCollapsed(mq.matches); };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [isMobile]);

  const toggleSidebar = useCallback(() => {
    if (isMobile) setMobileOpen(o => !o);
    else setCollapsed(c => !c);
  }, [isMobile]);

  const navigate = useCallback((next: Area) => {
    onArea(next);
    if (isMobile) setMobileOpen(false);
  }, [onArea, isMobile]);

  /* Avatar initials */
  const initials = studentName
    .split(" ")
    .map(w => w[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");

  const currentPage = NAV_AREAS.find(n => n.id === area)?.label ?? "Overview";

  return (
    <ShellContext.Provider value={{ area, setArea: navigate, collapsed, setCollapsed }}>
      <div
        className="sp-root sp-shell"
        data-collapsed={!isMobile && collapsed ? "true" : undefined}
        data-mobile-open={isMobile && mobileOpen ? "true" : undefined}
      >
        {/* ── Topbar ─────────────────────────────────────────── */}
        <header className="sp-topbar">
          <button
            className="sp-topbar-toggle"
            onClick={toggleSidebar}
            aria-label={mobileOpen || !collapsed ? "Collapse sidebar" : "Expand sidebar"}
          >
            {isMobile && mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          <div className="sp-topbar-divider" />

          <a href="/" className="sp-topbar-brand" aria-label="AIU Student Portal home">
            <img src="/aiu-official-logo-trim.png" alt="" width="32" height="32" />
            <div className="sp-topbar-brand-name">
              <strong>AIU Portal</strong>
              <small>Student Workspace</small>
            </div>
          </a>

          <div className="sp-topbar-divider" />

          <div className="sp-topbar-title" aria-current="page">
            <GraduationCap size={15} style={{ color: "var(--sp-ink-400)" }} />
            <span>Student</span>
            <ChevronRight size={13} style={{ color: "var(--sp-ink-400)" }} />
            {currentPage}
          </div>

          <div className="sp-topbar-actions">
            <button className="sp-topbar-icon-btn" aria-label={`Notifications${notificationCount > 0 ? `, ${notificationCount} unread` : ""}`}>
              <Bell size={18} />
              {notificationCount > 0 && <span className="sp-notification-dot" />}
            </button>

            <div className="sp-identity-chip" role="button" tabIndex={0} aria-label="Your account">
              <div className="sp-avatar sp-avatar-sm">{initials}</div>
              <div className="sp-identity-chip-info">
                <strong>{studentName.split(" ")[0]}</strong>
                {studentId && <small>{studentId}</small>}
              </div>
            </div>
          </div>
        </header>

        {/* ── Sidebar backdrop (mobile) ───────────────────────── */}
        <div
          className="sp-sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />

        {/* ── Sidebar ────────────────────────────────────────── */}
        <aside className="sp-sidebar" aria-label="Student workspace navigation">
          <nav className="sp-sidebar-nav" role="navigation">
            <div className="sp-sidebar-section-label">Menu</div>

            {NAV_AREAS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className="sp-nav-item"
                aria-current={area === id ? "page" : undefined}
                onClick={() => navigate(id)}
                title={collapsed && !isMobile ? label : undefined}
              >
                <span className="sp-nav-item-icon"><Icon size={18} /></span>
                <span className="sp-nav-item-label">{label}</span>
              </button>
            ))}
          </nav>

          {/* Profile strip */}
          <div className="sp-sidebar-footer">
            <div className="sp-sidebar-profile">
              <div className="sp-avatar sp-avatar-sm">{initials}</div>
              <div className="sp-sidebar-profile-info">
                <strong>{studentName}</strong>
                {semester && <small>{semester}</small>}
              </div>
            </div>
            {onSignOut && (
              <button
                className="sp-nav-item"
                style={{ marginTop: "var(--sp-space-1)", color: "var(--sp-sidebar-text-muted)" }}
                onClick={onSignOut}
              >
                <span className="sp-nav-item-icon"><LogOut size={16} /></span>
                <span className="sp-nav-item-label">Sign out</span>
              </button>
            )}
          </div>
        </aside>

        {/* ── Main content ───────────────────────────────────── */}
        <main className="sp-main" id="sp-main-content">
          <div className="sp-content">
            {children}
          </div>
        </main>
      </div>
    </ShellContext.Provider>
  );
}
