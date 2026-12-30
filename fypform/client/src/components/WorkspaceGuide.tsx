import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, CheckCircle2, ChevronDown, Compass } from "lucide-react";
import "./workspace-guide.css";

export type GuideStep = { title: string; description: string; done?: boolean; action: () => void };

export function WorkspaceGuide({ title, description, steps }: { title: string; description: string; steps: GuideStep[] }) {
  const [expanded, setExpanded] = useState(true);
  const reduced = useReducedMotion();
  return <section className="workspace-guide" aria-label={title}>
    <div className="workspace-guide-heading">
      <span className="workspace-guide-symbol"><Compass size={23} aria-hidden="true" /></span>
      <div><h2>{title}</h2><p>{description}</p></div>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} aria-label={expanded ? "Collapse workspace guide" : "Expand workspace guide"}>
        <ChevronDown size={18} style={{ transform: expanded ? "rotate(180deg)" : undefined }} />
      </button>
    </div>
    <AnimatePresence initial={false}>{expanded && <motion.div className="workspace-guide-steps"
      initial={reduced ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: reduced ? "auto" : 0 }} transition={{ duration: .2 }}>
      {steps.map((step, index) => <motion.button type="button" key={step.title} onClick={step.action}
        whileHover={reduced ? undefined : { y: -3 }} whileTap={reduced ? undefined : { scale: .99 }}>
        <span className={"workspace-guide-number" + (step.done ? " complete" : "")}>{step.done ? <CheckCircle2 size={19} aria-label="Complete" /> : String(index + 1).padStart(2, "0")}</span>
        <strong>{step.title}<ArrowUpRight size={16} aria-hidden="true" /></strong><span>{step.description}</span>
      </motion.button>)}
    </motion.div>}</AnimatePresence>
  </section>;
}

export function goToSection(id: string) {
  const element = document.getElementById(id);
  element?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  if (element) { element.setAttribute("tabindex", "-1"); element.focus({ preventScroll: true }); }
}
