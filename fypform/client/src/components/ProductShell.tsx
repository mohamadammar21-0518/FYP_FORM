import "../pages/cohort.css";
import "./workspace.css";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { useUser } from "@clerk/react";
import { LayoutDashboard, PanelLeftClose, PanelLeftOpen, ArrowUpRight, GraduationCap, UsersRound, ChartNoAxesCombined, CalendarDays, Activity, ContactRound, Files, ClipboardCheck, MessagesSquare, FileText, type LucideIcon } from "lucide-react";
import "./product-shell.css";

const sectionIcons: Record<string, LucideIcon> = {
  "Assigned students": UsersRound,
  "People & assignments": ContactRound,
  "Student records": Files,
  "Attendance submissions": ClipboardCheck,
  "Advising activity": MessagesSquare,
  Analytics: ChartNoAxesCombined,
  "Appointments and messages": CalendarDays,
  "Weekly simulation": Activity,
};

export default function ProductShell({ children }: { children: ReactNode }) {
  const { isSignedIn } = useUser();
  return <WorkspaceShell enabled={!!isSignedIn}>{children}</WorkspaceShell>;
}

/** Navigation can be exercised with fictional pages without a Clerk session. */
export function WorkspaceShell({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const [path] = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const idPrefix = useId().replace(/:/g, "");
  const [sections, setSections] = useState<{ id: string; title: string; action?: boolean }[]>([]);
  const [overviewId, setOverviewId] = useState("");
  const [search, find] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [active, setActive] = useState("");

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const scan = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const pageButtons = Array.from(root.current?.querySelectorAll<HTMLButtonElement>("main > .workspace-tabs button,main > .admin-console-nav button") ?? []);
        const headings = Array.from(root.current?.querySelectorAll("main h2") ?? []).filter(h => !h.closest("dialog,[role=dialog],[hidden]"));
        let items: typeof sections;
        if (pageButtons.length) {
          pageButtons.forEach((button, index) => { button.id ||= idPrefix + "-workspace-page-" + index; });
          setOverviewId(pageButtons[0].id);
          const selected = pageButtons.find(b => b.getAttribute("aria-current") === "page" || b.getAttribute("aria-pressed") === "true");
          if (selected) setActive(selected.id);
          items = pageButtons.slice(1).map(b => ({ id: b.id, title: b.textContent?.trim() ?? "", action: true }));
        } else {
          setOverviewId("");
          items = headings.map((heading, index) => {
            heading.id ||= idPrefix + "-workspace-section-" + index;
            return { id: heading.id, title: heading.textContent?.trim() ?? "" };
          }).filter(h => h.title);
        }
        setSections(old => JSON.stringify(old) === JSON.stringify(items) ? old : items);
      }, 100);
    };
    scan();
    const observer = new MutationObserver(scan);
    if (root.current) observer.observe(root.current, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "aria-current", "aria-pressed"] });
    return () => { observer.disconnect(); clearTimeout(timer); };
  }, [enabled, path, idPrefix]);

  const scrollTo = (element: Element | null) => element?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  const role = path.startsWith("/admin") ? "Administration" : path.startsWith("/advisor") ? "Advising workspace" : "Student workspace";
  const home = path.startsWith("/advisor") ? "/advisor" : path.startsWith("/admin") ? "/admin" : "/";
  const isOverview = !active || active === overviewId;

  return <div className={enabled ? "product-shell" : "product-public"} data-collapsed={collapsed}>
    {enabled && <>
      <a className="product-skip" href="#product-content">Skip to workspace</a>
      <aside className="product-rail">
        <a href={home} className="product-brand"><GraduationCap size={26} /><span>AIU<span className="product-brand-sub">Progress platform</span></span></a>
        <div className="product-role">{role}</div>
        <button className="product-collapse" onClick={() => setCollapsed(v => !v)} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
        <nav aria-label="Workspace sections">
          <a href="#product-content" aria-label="Workspace overview" aria-current={isOverview ? "page" : undefined} className={isOverview ? "selected" : ""} onClick={event => {
            event.preventDefault();
            root.current?.querySelector<HTMLButtonElement>("main > .workspace-tabs button,main > .admin-console-nav button")?.click();
            setActive(overviewId);
            requestAnimationFrame(() => scrollTo(document.getElementById("product-content")));
          }}><LayoutDashboard size={17} /><span>Workspace overview</span></a>
          {sections.map(section => {
            const SectionIcon = sectionIcons[section.title] ?? FileText;
            return <a key={section.id} aria-label={section.title} className={active === section.id ? "selected" : ""} aria-current={active === section.id ? "page" : undefined} href={"#" + section.id} onClick={event => {
            event.preventDefault();
            setActive(section.id);
            const target = document.getElementById(section.id);
            if (section.action) (target as HTMLButtonElement | null)?.click();
            else scrollTo(target);
          }}><span className="product-index"><SectionIcon size={19} aria-hidden="true" /></span><span>{section.title}</span></a>;
          })}
        </nav>
        <a className="product-university" href="https://aiu.edu.my" target="_blank" rel="noreferrer">University website <ArrowUpRight size={15} /></a>
      </aside>
    </>}
    <div id="product-content" className="product-content">
    {enabled&&<div className="desk-head"><div><small>AIU / {role}</small><strong>{sections.find(s=>s.id===active)?.title??"Overview"}</strong></div>
    <div className="desk-search"><input type="search" aria-label="Find a workspace section" value={search} placeholder="Find a section…" onChange={e=>find(e.target.value)} onKeyDown={e=>{if(e.key==="Escape")find("");if(e.key==="Enter")e.currentTarget.parentElement?.querySelector("button")?.click()}}/>
    {search&&<div>{sections.filter(s=>s.title.toLowerCase().includes(search.toLowerCase())).map(s=><button key={s.id} onClick={()=>{find("");setActive(s.id);const el=document.getElementById(s.id);if(s.action)el?.click();else scrollTo(el)}}>{s.title}</button>)}{!sections.some(s=>s.title.toLowerCase().includes(search.toLowerCase()))&&<p>No matching sections</p>}</div>}</div></div>}
    <div ref={root}>{children}</div></div>
  </div>;
}

