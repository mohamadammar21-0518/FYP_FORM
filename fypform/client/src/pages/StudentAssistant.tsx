import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Markdown from "react-markdown";
import { Sparkles, X, Send, Square, Trash2, ArrowUpRight, ShieldCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { readEvents } from "@shared/assistantStream";
import { linkSourceCitations } from "@shared/assistantSources";
import "./student-assistant.css";

type Message = { question: string; answer: string };
export default function StudentAssistant({ lockRecords=false, role = "student",advisor,demo }: { lockRecords?:boolean; client: ReturnType<typeof trpc.createClient>; role?: "student" | "advisor";advisor?:string;demo?:number }) {
  const { getToken, userId } = useAuth();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState(false);
  useEffect(()=>{if(lockRecords)setRecords(false)},[lockRecords]);
  const [sources, setSources] = useState<{ id: string; title: string; url?: string }[]>([]);
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(()=>{
    function explain(e:Event){if(!busy){setRecords(false);setDraft((e as CustomEvent<string>).detail);setOpen(true)}else setOpen(true)}
    window.addEventListener("explain-lab",explain);
    return ()=>window.removeEventListener("explain-lab",explain);
  },[busy]);
  const prompts = role === "student" ? ["Explain my saved results", "Summarize my shared advisor follow-up", "How do I upload a result sheet?", "Review my abstract structure"] : ["How do I review my assigned students?", "How should I structure constructive feedback?", "Explain achievement sharing"];
  async function request(path: string, init?: RequestInit) {
    const token = await getToken();
    const response = await fetch(`/api/assistant/${path}?role=${role}${demo ? "&demo="+demo : ""}`, { ...init, headers: { ...(advisor ? {"X-CFGS-Advisor":advisor} : {}), "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
    if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || "The assistant is unavailable. Try again."); }
    return response;
  }
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    setLoading(true); setError("");
    request("history", { signal: abort.signal }).then(response => response.json()).then(rows => { if (!abort.signal.aborted) setMessages(rows); })
      .catch(error => { if (!abort.signal.aborted) setError(error.message); }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    input.current?.focus();
    return () => abort.abort();
  }, [open, userId, role]);
  useEffect(() => () => controller.current?.abort(), [userId]);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, busy]);
  function close() { setOpen(false); controller.current?.abort(); trigger.current?.focus(); }
  async function send(question: string) {
    if (busy || loading || !question.trim()) return;
    setBusy(true); setError(""); setSources([]);
    const abort = new AbortController(); controller.current = abort;
    setMessages(rows => [...rows, { question: question.trim(), answer: "" }]);
    try {
      const response = await request("chat", { method: "POST", signal: abort.signal, body: JSON.stringify({ question: question.trim(), includeRecords: !lockRecords && records }) });
      if (!response.body) throw new Error("No response received.");
      let done = false;
      for await (const event of readEvents(response.body)) {
        if (event.type === "sources") setSources(event.sources);
        if (event.type === "delta") setMessages(rows => rows.map((row, index) => index === rows.length - 1 ? { ...row, answer: row.answer + event.text } : row));
        if (event.type === "error") throw new Error(event.message);
        if (event.type === "done") done = true;
      }
      if (!done) throw new Error("The answer was interrupted and has not been saved.");
      setDraft("");
    } catch (error) { setError(abort.signal.aborted ? "Answer stopped. This partial answer has not been saved." : error instanceof Error ? error.message : "Unable to get an answer."); }
    finally { setBusy(false); controller.current = null; }
  }
  return <aside className="student-assistant" aria-label={`${role} copilot`}>
    <AnimatePresence>{open && <motion.section id="student-chat-panel" aria-labelledby="student-chat-title" initial={reduced ? false : { opacity: 0, y: 16, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} onKeyDown={event => { if (event.key === "Escape") close(); }}>
      <header className="copilot-header"><div><span className="copilot-eyebrow"><Sparkles size={14} /> AIU COMPANION</span><h2 id="student-chat-title">{role === "advisor" ? "Advisor" : "Student"} copilot</h2></div><button type="button" aria-label="Close copilot" onClick={close}><X size={20} /></button></header>
      <details className="copilot-about"><summary><ShieldCheck size={14} aria-hidden="true" /> About your data & sources</summary><p className="copilot-disclosure">Uses portal guidance and linked AIU sources reviewed in December 2026. Check cited policies with your advisor. Questions and recent conversation are sent to OpenAI and saved in your account.</p></details>
      <label className="copilot-consent"><input type="checkbox" checked={!lockRecords&&records} disabled={busy||lockRecords} onChange={event => setRecords(event.target.checked)} /> {lockRecords?"Record access locked in Privacy":role === "student" ? "Include my courses, results and shared follow-up" : "Include aggregate progress for my assigned students"}</label>
      <div ref={log} className="student-chat-log" role="log" aria-label="Conversation" aria-live="off">
        {loading && <p role="status" className="portal-skeleton">Loading conversation…</p>}
        {!messages.length && !loading && <div className="copilot-welcome"><Sparkles size={28} /><span className="copilot-welcome-kicker">A LITTLE CLARITY, ANYTIME</span><h3>Let�s find your<br/><em>next step.</em></h3><p>Explore your progress, navigate the portal or shape your ideas.</p></div>}
        {messages.map(({ question, answer }, index) => <article key={index}><p className="copilot-question"><strong>You</strong><br />{question}</p><div className="copilot-answer"><strong>Copilot</strong><Markdown skipHtml>{linkSourceCitations(answer) || (busy ? "Thinking…" : "No answer received.")}</Markdown></div></article>)}
      </div>
      <span className="sr-only" role="status">{busy ? "Copilot is answering" : "Ready"}</span>
      {!!sources.length && <div className="copilot-sources" aria-label="Reference material supplied">{sources.map(source => source.url ? <a key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.id} · {source.title}</a> : <span key={source.id} title={source.title}>{source.id} · {source.title}</span>)}</div>}
      {!messages.length && <div className="student-chat-prompts">{prompts.map(prompt => <button type="button" key={prompt} disabled={busy || loading} onClick={() => { setDraft(prompt); input.current?.focus(); }}>{prompt}<ArrowUpRight size={14} aria-hidden="true" /></button>)}</div>}
      {error && <p className="copilot-error" role="alert">{error}</p>}
      <form onSubmit={event => { event.preventDefault(); void send(draft); }}><label htmlFor="student-chat-question">Ask your copilot</label><textarea ref={input} id="student-chat-question" value={draft} onChange={event => setDraft(event.target.value)} maxLength={2000} rows={2} disabled={busy} placeholder="What would you like to understand?" onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(draft); } }} /><small className="copilot-compose-hint">Enter to send � Shift + Enter for a new line</small><div className="copilot-actions"><button type="button" disabled={busy || loading || !messages.length} onClick={async () => { if (!window.confirm("Delete your saved conversation?")) return; try { await request("clear", { method: "POST" }); setMessages([]); setSources([]); setError(""); } catch (error) { setError(error instanceof Error ? error.message : "Unable to clear history."); } }}><Trash2 size={16} /> Clear</button>{busy ? <button type="button" onClick={() => controller.current?.abort()}><Square size={14} /> Stop</button> : <button type="submit" disabled={loading || !draft.trim()}><Send size={16} /> Send</button>}</div></form>
    </motion.section>}</AnimatePresence>
    <button ref={trigger} type="button" className="copilot-trigger" aria-expanded={open} aria-controls={open ? "student-chat-panel" : undefined} onClick={() => open ? close() : setOpen(true)}><Sparkles size={18} /> {open ? "Close copilot" : "Ask AIU copilot"}</button>
  </aside>;
}
