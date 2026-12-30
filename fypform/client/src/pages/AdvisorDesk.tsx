import { useState, useRef, useEffect } from "react";
import { useDesktopPageMotion } from "@/hooks/useDesktopPageMotion";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  MessageCircle,
  History,
  Activity,
  Bell,
  Send,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";
import type { CurrentSemester } from "@shared/studentPortal";
import type { weeklyEstimates } from "@shared/weeklyModel";
import model from "@shared/weekly-model.json";
import { trpc } from "@/lib/trpc";
import { useConsultations, signalInboxChange } from "./Consultations";
import "./advisor-desk.css";

type Client = ReturnType<typeof trpc.createClient>;
type Command = Parameters<Client["consultations"]["act"]["mutate"]>[0];
const format = (d: Date, options: Intl.DateTimeFormatOptions) =>
  new Date(d).toLocaleString("en-GB", {
    ...options,
    timeZone: "Asia/Kuala_Lumpur",
  });
const date = (d: Date) =>
  format(d, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const time = (d: Date) =>
  format(d, { hour: "2-digit", minute: "2-digit", hour12: true });
const pages = ["Meetings", "Messages", "History", "Recovery", "Inbox"];
const icons = [CalendarDays, MessageCircle, History, Activity, Bell];
const pct = (v: number) => (v * 100).toFixed(1) + "%";
export function AdvisorDesk({
  target,
  client,
  owner,
  advisor,
  current,
  demo,
  runs,
  attendance,
}: {
  target?: {page:string};
  client: Client;
  owner: string;
  advisor?: string;
  current: CurrentSemester;
  demo?: number;
  runs?: ReturnType<typeof weeklyEstimates>;
  attendance: () => void;
}) {
  const identity = { role: "student" as const, demo };
  const feed = useConsultations(client, identity);
  const progress = useQuery({
    queryKey: ["advisor-recovery", owner],
    enabled: !demo,
    queryFn: () => client.progress.mine.query(),
    refetchOnMount: "always",
  });
  const [page, go] = useState("Meetings"),
    [draft, write] = useState(""),
    [topic, describe] = useState(""),
    [filter, search] = useState(""),
    [status, selectStatus] = useState("All"),
    [notice, tell] = useState("");
  const motionScope = useDesktopPageMotion(page);
  const [day, pickDay] = useState(""),
    [chosen, pick] = useState<number>(),
    [cancel, ask] = useState<number>(),
    [week, inspect] = useState<number>();
  useEffect(()=>{
    if(target && pages.includes(target.page)){
      go(target.page);
      ask(undefined);
      tell("");
    }
  },[target]);
  const thread = useRef<HTMLDivElement>(null),
    composer = useRef<HTMLTextAreaElement>(null);
  const mutation = useMutation({
    mutationFn: (command: Command) => client.consultations.act.mutate(command),
    onSuccess: (_, cmd) => {
      signalInboxChange();
      if (cmd.action === "message") write("");
      if (cmd.action === "request") {
        describe("");
        pick(undefined);
      }
      ask(undefined);
      tell(
        (
          {
            message: "Message sent.",
            request: "Request sent. Your advisor will confirm the time.",
            cancel: "Appointment cancelled.",
            read: "Marked as read.",
            demoSlots:
              "Calendar refreshed. Only unbooked practice times are shown.",
            finishTask: "Follow-up completed.",
            reopenTask: "Follow-up reopened.",
          } as Record<string, string>
        )[cmd.action]
      );
    },
    onSettled: () => feed.refetch().then(() => {}),
  });
  function act(
    action: Command["action"],
    id?: number,
    version?: number,
    body = ""
  ) {
    tell("");
    mutation.mutate({
      identity,
      action,
      id,
      version,
      body,
      key: crypto.randomUUID(),
    });
  }
  function visit(view: string) {
    go(view);
    ask(undefined);
    tell("");
    if (!mutation.isPending) mutation.reset();
  }
  function chat(text: string) {
    if (!draft) write(text);
    visit("Messages");
    requestAnimationFrame(() => composer.current?.focus());
  }
  const latestMessage = feed.data?.messages.find(m => m.kind === "message")?.id;
  useEffect(() => {
    if (page === "Messages" && thread.current)
      thread.current.scrollTop = thread.current.scrollHeight;
  }, [page, latestMessage]);
  if (!feed.data)
    return (
      <div className="sdb-card" role="status">
        {feed.error ? (
          <>
            {feed.error.message}{" "}
            <button onClick={() => void feed.refetch()}>Retry</button>
          </>
        ) : (
          "Loading your advisor calendar…"
        )}
      </div>
    );
  const { calendar, messages, tasks = [] } = feed.data;
  const open = calendar.filter(
    s => s.status === "available" && +s.starts > Date.now()
  );
  const days = Array.from(new Set(open.map(s => date(s.starts))));
  const selectedDay = days.includes(day) ? day : days[0];
  const slot = open.find(
    s => s.id === chosen && date(s.starts) === selectedDay
  );
  const upcoming = calendar.filter(
    s => ["confirmed", "requested"].includes(s.status) && +s.starts > Date.now()
  );
  const past = calendar
    .filter(s => s.status !== "available" && !upcoming.includes(s))
    .reverse();
  const activity = messages.filter(
    m =>
      ["request", "confirm", "decline", "cancel", "complete"].includes(
        m.kind
      ) &&
      (status === "All" || m.body.startsWith("Meeting " + status)) &&
      (m.body + " " + date(m.created))
        .toLowerCase()
        .includes(filter.trim().toLowerCase())
  );
  const visible = past.filter(
    s =>
      (status === "All" || status === s.status) &&
      [s.topic, date(s.starts), s.status]
        .join(" ")
        .toLowerCase()
        .includes(filter.trim().toLowerCase())
  );
  const chatLog = messages.filter(m => m.kind === "message").reverse();
  const rows = demo ? (runs ?? []) : (progress.data?.runs ?? []);
  const last = rows.at(-1),
    point = rows.find(r => r.week === week) ?? last;
  const pending = tasks.filter(t => !t.completedAt);
  const name = advisor || "Academic advisor";
  const urgent = current.courseAttendance.filter(
    c =>
      c.attendancePercentage != null &&
      String(c.attendancePercentage).trim() &&
      Number(c.attendancePercentage) < 80
  );
  const followups = (
    <section>
      <h3>
        Shared follow-ups <small>{pending.length} open</small>
      </h3>
      {!tasks.length && (
        <p>Your advisor’s shared actions will appear here after a meeting.</p>
      )}
      {tasks.map(t => (
        <article key={t.id}>
          <small>
            Meeting · {String(t.date)} {t.dueDate && " · Due " + t.dueDate}
          </small>
          <h4>{t.action}</h4>
          <button
            onClick={() =>
              act(t.completedAt ? "reopenTask" : "finishTask", t.id)
            }
          >
            <CheckCircle2 size={15} />
            {t.completedAt ? "Completed · Reopen" : "Mark complete"}
          </button>
        </article>
      ))}
    </section>
  );
  return (
    <div className="mentor" ref={motionScope}>
      <header id="assigned-advisor">
        <span className="monogram">
          {name
            .split(" ")
            .slice(0, 2)
            .map(s => s[0])
            .join("")}
        </span>
        <div>
          <small>My academic advisor</small>
          <h2>{name}</h2>
          <span>
            {current.studentId} · {current.semester}
          </span>
        </div>
        <button onClick={() => chat("")}>
          <MessageCircle size={17} /> Message advisor
        </button>
      </header>
      <nav aria-label="Advisor workspace">
        {pages.map((label, i) => {
          const Icon = icons[i];
          const count =
            label === "Inbox"
              ? messages.filter(m => !m.studentRead).length
              : label === "Messages"
                ? chatLog.filter(m => !m.studentRead).length
                : label === "Recovery"
                  ? pending.length
                  : 0;
          return (
            <button
              key={label}
              aria-pressed={page === label}
              onClick={() => visit(label)}
            >
              <Icon size={17} />
              {label}
              {count > 0 && <b>{count}</b>}
            </button>
          );
        })}
      </nav>
      {feed.error && (
        <p role="alert">Sync interrupted. Retrying automatically.</p>
      )}
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
      <div role="status">{mutation.isPending ? "Saving…" : notice}</div>
      <fieldset disabled={mutation.isPending} key={page}>
        {page === "Meetings" && (
          <div className="mgrid">
            <section>
              <small>Appointment planner · Malaysia time (UTC+8)</small>
              <h3>Find a time</h3>
              {open.length ? (
                <>
                  <h4>1 · Choose a date</h4>
                  <div className="choices">
                    {days.map(d => (
                      <button
                        key={d}
                        aria-pressed={selectedDay === d}
                        onClick={() => {
                          pickDay(d);
                          pick(undefined);
                        }}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                  <h4>2 · Select a start time</h4>
                  <div className="choices">
                    {open
                      .filter(s => date(s.starts) === selectedDay)
                      .map(s => (
                        <button
                          key={s.id}
                          aria-pressed={slot?.id === s.id}
                          onClick={() => pick(s.id)}
                        >
                          {time(s.starts)}
                        </button>
                      ))}
                  </div>
                  <h4>3 · What would you like to discuss?</h4>
                  <div className="choices">
                    {["Course planning", "Attendance", "Recovery plan"].map(
                      t => (
                        <button
                          key={t}
                          onClick={() =>
                            describe(
                              topic ? topic.slice(0, 1180) + " · " + t : t
                            )
                          }
                        >
                          {t}
                        </button>
                      )
                    )}
                  </div>
                  <textarea
                    aria-label="Meeting topic"
                    maxLength={1200}
                    placeholder="Add a topic or question for your advisor"
                    value={topic}
                    onChange={e => describe(e.target.value)}
                  />
                  <p>
                    {slot
                      ? selectedDay + " · " + time(slot.starts) + " MYT"
                      : chosen
                        ? "That slot is unavailable. Select another time."
                        : "Select a time to review your request."}
                  </p>
                  <button
                    className="primary"
                    disabled={!slot || !topic.trim()}
                    onClick={() =>
                      act("request", slot?.id, slot?.version, topic)
                    }
                  >
                    Request meeting <ArrowUpRight size={16} />
                  </button>
                </>
              ) : (
                <p>
                  Your advisor has no open times. Ask for availability and
                  include two times that work for you.
                </p>
              )}
              <div className="choices">
                <button
                  onClick={() =>
                    chat("Could we arrange a meeting? I’m available ")
                  }
                >
                  Ask for another time
                </button>
                {demo && (
                  <button onClick={() => act("demoSlots")}>
                    Add practice times
                  </button>
                )}
              </div>
            </section>
            <aside>
              <section>
                <h3>
                  Upcoming <small>{upcoming.length}</small>
                </h3>
                {!upcoming.length && (
                  <p>No upcoming meetings. Your requests will appear here.</p>
                )}
                {upcoming.map(s => (
                  <article key={s.id}>
                    <small>
                      {s.status === "requested"
                        ? "Awaiting confirmation"
                        : "Confirmed"}
                    </small>
                    <h4>
                      {date(s.starts)} · {time(s.starts)} MYT
                    </h4>
                    <p>{s.topic}</p>
                    {cancel === s.id ? (
                      <div className="choices">
                        <button onClick={() => ask(undefined)}>
                          Keep meeting
                        </button>
                        <button onClick={() => act("cancel", s.id, s.version)}>
                          Confirm cancellation
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => ask(s.id)}>
                        Cancel appointment
                      </button>
                    )}
                  </article>
                ))}
              </section>
              {followups}
            </aside>
          </div>
        )}
        {page === "Messages" && (
          <section>
            <h3>
              Conversation <small>Malaysia time</small>
            </h3>
            <div ref={thread} className="thread">
              {!chatLog.length && (
                <p>
                  Start a conversation about your courses, a meeting or your
                  recovery plan.
                </p>
              )}
              {chatLog.map(m => (
                <article
                  className={m.sender === "student" ? "mine" : ""}
                  key={m.id}
                >
                  <small>
                    {m.sender === "student" ? "You" : name} · {date(m.created)}{" "}
                    · {time(m.created)}
                  </small>
                  <p>{m.body}</p>
                  {!m.studentRead && (
                    <button onClick={() => act("read", m.id)}>
                      Mark as read
                    </button>
                  )}
                </article>
              ))}
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                act("message", undefined, undefined, draft);
              }}
            >
              <textarea
                ref={composer}
                maxLength={1200}
                aria-label="Message"
                placeholder="Write to your advisor…"
                value={draft}
                onChange={e => write(e.target.value)}
              />
              <div className="choices">
                <button className="primary" disabled={!draft.trim()}>
                  <Send size={15} /> Send message
                </button>
                <small>{draft.length} / 1200</small>
              </div>
            </form>
          </section>
        )}
        {page === "History" && (
          <div className="mgrid">
            <section>
              <h3>Meeting history</h3>
              <div className="choices">
                <input
                  type="search"
                  aria-label="Search meetings"
                  placeholder="Search topic or date"
                  value={filter}
                  onChange={e => search(e.target.value)}
                />
                <select
                  aria-label="Filter meetings"
                  value={status}
                  onChange={e => selectStatus(e.target.value)}
                >
                  {[
                    "All",
                    "completed",
                    "declined",
                    "cancelled",
                    "confirmed",
                    "requested",
                  ].map(s => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              {!visible.length && !activity.length && (
                <p>
                  {past.length || filter || status !== "All"
                    ? "No matching meetings."
                    : "Past appointments and cancellations will appear here."}
                </p>
              )}
              {visible.map(s => (
                <article key={s.id}>
                  <small>
                    {date(s.starts)} · {time(s.starts)} MYT · {s.status}
                  </small>
                  <h4>{s.topic}</h4>
                  <button
                    onClick={() =>
                      chat("Following up on " + date(s.starts) + ": ")
                    }
                  >
                    Follow up
                  </button>
                </article>
              ))}
              {activity.length > 0 && (
                <>
                  <h4>Booking activity</h4>
                  {activity.map(m => (
                    <article key={m.id}>
                      <small>
                        {date(m.created)} · {time(m.created)} MYT ·{" "}
                        {m.sender === "student" ? "You" : name}
                      </small>
                      <p>{m.body}</p>
                    </article>
                  ))}
                </>
              )}
            </section>
            {followups}
          </div>
        )}
        {page === "Recovery" && (
          <div className="mgrid">
            <section>
              <small>
                {demo ? "Practice data · " : ""}Weekly risk estimate
              </small>
              <h3>
                {last?.active
                  ? "Advisor review active"
                  : last && last.score >= model.threshold
                    ? "Watch this week"
                    : last && rows.some(r => r.active)
                      ? "Recovery confirmed"
                      : last
                        ? "Below alert threshold"
                        : "No weekly estimate"}
              </h3>
              {point ? (
                <>
                  <div className="weekbars">
                    {rows.map(r => (
                      <button
                        key={r.week}
                        aria-pressed={point === r}
                        onClick={() => inspect(r.week)}
                        aria-label={"Week " + r.week + " risk " + pct(r.score)}
                      >
                        <i
                          style={{
                            height: Math.max(3, r.score * 115),
                            background:
                              r.score >= model.threshold
                                ? "#c05729"
                                : "#16837a",
                          }}
                        />
                        W{r.week}
                      </button>
                    ))}
                  </div>
                  <h4>
                    Week {point.week} · {pct(point.score)} estimated risk
                  </h4>
                  <p>
                    {pct(point.rate)} average attendance across reported
                    courses. The model flags two consecutive weeks at or above{" "}
                    {pct(model.threshold)} and clears the alert after two below
                    it.
                  </p>
                </>
              ) : (
                <p>
                  {progress.isError
                    ? "Could not load weekly estimates."
                    : progress.isLoading
                      ? "Loading estimates…"
                      : "Weekly estimates need Semester 1 GPA and consecutive Semester 2 attendance reports from week 1."}
                </p>
              )}
              <button
                className="primary"
                onClick={() =>
                  chat(
                    "Could we review my " +
                      (point ? "week " + point.week + " " : "") +
                      "recovery plan together?"
                  )
                }
              >
                Discuss my plan
              </button>
              {messages
                .filter(m => m.kind === "weekly")
                .map(m => (
                  <article key={m.id}>
                    <small>{date(m.created)}</small>
                    <p>{m.body}</p>
                  </article>
                ))}
            </section>
            <aside>
              <section>
                <h3>Attendance below 80%</h3>
                {urgent.map(c => (
                  <p key={c.courseCode}>
                    {c.courseCode} · {c.attendancePercentage}%
                  </p>
                ))}
                {!urgent.length && <p>No recorded courses below the guide.</p>}
                <button onClick={attendance}>
                  View attendance <ArrowUpRight size={15} />
                </button>
              </section>
              {followups}
            </aside>
          </div>
        )}
        {page === "Inbox" && (
          <section>
            <h3>
              Updates{" "}
              <small>
                {messages.filter(m => !m.studentRead).length} unread
              </small>
            </h3>
            {!messages.length && (
              <p>
                Meeting updates, messages and weekly alerts will appear here.
              </p>
            )}
            {messages.map(m => (
              <article key={m.id}>
                <small>
                  {m.kind} · {date(m.created)} · {time(m.created)} MYT
                </small>
                <p>{m.body}</p>
                <div className="choices">
                  {!m.studentRead && (
                    <button onClick={() => act("read", m.id)}>
                      Mark as read
                    </button>
                  )}
                  <button
                    onClick={() =>
                      visit(
                        m.kind === "weekly"
                          ? "Recovery"
                          : m.kind === "message"
                            ? "Messages"
                            : "Meetings"
                      )
                    }
                  >
                    View{" "}
                    {m.kind === "weekly"
                      ? "recovery"
                      : m.kind === "message"
                        ? "messages"
                        : "meetings"}
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </fieldset>
    </div>
  );
}
