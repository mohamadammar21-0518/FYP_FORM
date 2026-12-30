import {useAdvisorPreferences} from "./AdvisorPreferences";
import { useDesktopPageMotion } from "@/hooks/useDesktopPageMotion";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { trpc } from "@/lib/trpc";
import "./advisor-calendar.css";
import { CalendarDays, MessageSquare, Clock, Send } from "lucide-react";

type Client = ReturnType<typeof trpc.createClient>;
type Command = Parameters<Client["consultations"]["act"]["mutate"]>[0];
type Identity = Command["identity"];
export function signalInboxChange() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("aiu-inbox");
  channel.postMessage("refresh");
  channel.close();
}
export function useConsultations(
  client: Client,
  identity: Identity,
  enabled = true
) {
  const { userId } = useAuth();
  const cache = useQueryClient();
  useEffect(() => {
    if (!enabled || !userId || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("aiu-inbox");
    channel.onmessage = () =>
      void cache.invalidateQueries(
        { queryKey: ["consultations", userId] },
        { cancelRefetch: false }
      );
    return () => channel.close();
  }, [cache, userId, enabled]);
  return useQuery({
    queryKey: ["consultations", userId, identity],
    enabled: enabled && !!userId,
    queryFn: () => client.consultations.feed.query({ identity }),
    refetchInterval: 10000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
    retry: 1,
  });
}

const zone = "Asia/Kuala_Lumpur";
function stamp(value: Date) {
  return new Date(value).toLocaleString("en-MY", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: zone,
  });
}
function localDay(offset: number) {
  return new Date(Date.now() + (offset * 24 + 8) * 3600000)
    .toISOString()
    .slice(0, 10);
}
export function AdvisorCalendar({
  student,
  students,
}: {
  student?: string;
  students: { id: string; name: string }[];
}) {
  const { client } = trpc.useUtils();
  const cache = useQueryClient();
  const identity = { role: "advisor" as const, student };
  const feed = useConsultations(client, identity);
  const [page, go] = useState("Appointments");
  const motionScope = useDesktopPageMotion<HTMLElement>(page);
  const prefs=useAdvisorPreferences();
  const [day, date] = useState(localDay(1));
  const [time, pick] = useState("10:00");
  const [person, select] = useState(student ?? "");
  const [drafts, write] = useState<Record<string, string>>({});
  const [notice, tell] = useState("");
  const [filter, setFilter] = useState("All");
  const [confirm, setConfirm] = useState<number>();
  const mutation = useMutation({
    mutationFn: (args: Command) => client.consultations.act.mutate(args),
    onSuccess: (_, args) => {
      signalInboxChange();
      setConfirm(undefined);
      if (
        args.action === "message" &&
        args.identity.role === "advisor" &&
        args.identity.student
      ) {
        const id = args.identity.student;
        write(old => ({ ...old, [id]: "" }));
      }
      tell(
        (
          {
            message: "Message sent.",
            publish: "Time published to the student calendar.",
            read: "Marked as read.",
            confirm: "Booking confirmed.",
            decline: "Request declined.",
            cancel: "Calendar updated.",
            complete: "Meeting completed.",
          } as Record<string, string>
        )[args.action]
      );
    },
    onSettled: () => cache.invalidateQueries({ queryKey: ["consultations"] }),
  });
  function act(
    action: Command["action"],
    id?: number,
    version?: number,
    body = "",
    starts?: string,
    recipient = student
  ) {
    tell("");
    mutation.mutate({
      identity: { role: "advisor", student: recipient },
      action,
      id,
      version,
      body,
      starts,
      key: crypto.randomUUID(),
    });
  }
  function change(next: string) {
    go(next);
    setConfirm(undefined);
    tell("");
    mutation.reset();
  }
  function reply(id: string) {
    select(id);
    change("Messages");
  }
  if (!feed.data)
    return (
      <section className="portal-sheet">
        <p role="status">
          {feed.error?.message ?? "Loading advisor calendar…"}
        </p>
        <button onClick={() => void feed.refetch()}>Retry</button>
      </section>
    );
  const { calendar, messages } = feed.data;
  const roster = students.filter(s => !student || s.id === student);
  const name = (id: string) => roster.find(s => s.id === id)?.name ?? id;
  const chat = messages.filter(m => m.kind === "message");
  const threads = roster
    .map(s => ({
      ...s,
      last: chat.find(m => m.student === s.id),
      unread: chat.filter(m => m.student === s.id && !m.advisorRead).length,
    }))
    .sort(
      (a, b) => b.unread - a.unread || (b.last?.id ?? 0) - (a.last?.id ?? 0)
    );
  const active = person || threads[0]?.id || "";
  const draft = drafts[active] ?? "";
  const slots = calendar
    .filter(s => ["requested", "confirmed", "available"].includes(s.status))
    .sort(
      (a, b) =>
        Number(b.status === "requested") - Number(a.status === "requested")
    );
  const shown =
    page === "History"
      ? calendar.filter(s => !slots.includes(s)).reverse()
      : slots.filter(s => filter === "All" || s.status === filter);
  const start = new Date(day + "T" + time + ":00+08:00");
  const taken = slots.some(s => +new Date(s.starts) === +start);
  return (
    <section className="acal" ref={motionScope}>
      <h2>Appointments and messages</h2>
      <fieldset disabled={mutation.isPending}>
        <nav aria-label="Advisor communications">
          {["Appointments", "Messages", "History", "Inbox"].map(label => (
            <button
              key={label}
              aria-pressed={page === label}
              onClick={() => change(label)}
            >
              {label}{" "}
              {!prefs.counts ? "" : label === "Messages"
                ? chat.filter(m => !m.advisorRead).length
                : label === "Inbox"
                  ? messages.filter(m => !m.advisorRead).length
                  : ""}
            </button>
          ))}
        </nav>
        <div role="status">{mutation.isPending ? "Saving…" : notice}</div>
        {mutation.error && <p role="alert">{mutation.error.message}</p>}
        {feed.isError && (
          <p role="alert">
            Updates paused.{" "}
            <button onClick={() => void feed.refetch()}>Retry</button>
          </p>
        )}
        {page === "Appointments" && (
          <form
            onSubmit={e => {
              e.preventDefault();
              act("publish", undefined, undefined, "", start.toISOString());
            }}
          >
            <h3>
              <CalendarDays size={19} /> Publish availability
            </h3>
            <nav aria-label="Quick dates">
              {Array.from({length:7},(_,offset)=>{
                const value=localDay(offset);
                return <button key={value} type="button" aria-pressed={day===value}
                  onClick={()=>{date(value);tell("")}}>
                  {new Date(value+"T12:00:00+08:00").toLocaleDateString("en-MY",{weekday:"short",day:"numeric",month:"short",timeZone:zone})}
                </button>
              })}
            </nav>
            <div className="atimes">
              <label>
                Meeting date (MYT)
                <input
                  type="date"
                  required
                  min={localDay(0)}
                  value={day}
                  onInput={e => date(e.currentTarget.value)}
                />
              </label>
              <label>
                Start time
                <select value={time} onChange={e => pick(e.target.value)}>
                  {Array.from({ length: 48 }, (_, i) => {
                    const t =
                      String(Math.floor(i / 2)).padStart(2, "0") +
                      (i % 2 ? ":30" : ":00");
                    return <option key={t}>{t}</option>;
                  })}
                </select>
              </label>
              <button
                className="primary"
                disabled={!day || +start <= Date.now() || taken}
              >
                Publish availability
              </button>
            </div>
            <small>
              {day && stamp(start)+" MYT · "}
              {taken
                ? "Already on your calendar"
                : !day || +start <= Date.now()
                  ? "Select a future date and time"
                  : "30 minutes · Malaysia time · Visible to all assigned students"}
            </small>
          </form>
        )}
        {page === "Appointments" && (
          <nav aria-label="Appointment status">
            {["All", "requested", "confirmed", "available"].map(f => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f === "requested" ? "Pending" : f} (
                {slots.filter(s => f === "All" || s.status === f).length})
              </button>
            ))}
          </nav>
        )}
        {(page === "Appointments" || page === "History") && (
          <div className="aschedule">
            {!shown.length && <p>No meetings in this view.</p>}
            {shown.map(s => {
              const past = +new Date(s.starts) <= Date.now();
              return (
                <article key={s.id}>
                  <div>
                    <strong>
                      <Clock size={15} /> {stamp(s.starts)} MYT
                    </strong>
                    <small>
                      {s.student
                        ? name(s.student) + " · " + s.student
                        : "Open to assigned students"}
                    </small>
                  </div>
                  <div>
                    <b data-state={s.status}>{s.status}</b>
                    <p>{s.topic}</p>
                  </div>
                  <div>
                    {s.status === "requested" && !past && (
                      <button
                        className="primary"
                        onClick={() => act("confirm", s.id, s.version)}
                      >
                        Confirm booking
                      </button>
                    )}
                    {s.status === "confirmed" && past && (
                      <button onClick={() => act("complete", s.id, s.version)}>
                        Complete meeting
                      </button>
                    )}
                    {s.student && (
                      <button onClick={() => reply(s.student!)}>
                        Message student
                      </button>
                    )}
                    {page === "Appointments" &&
                      (confirm === s.id ? (
                        <>
                          <button
                            onClick={() =>
                              act(
                                s.status === "requested" ? "decline" : "cancel",
                                s.id,
                                s.version
                              )
                            }
                          >
                            Yes, proceed
                          </button>
                          <button onClick={() => setConfirm(undefined)}>
                            Keep
                          </button>
                        </>
                      ) : (
                        <button onClick={() => setConfirm(s.id)}>
                          {s.status === "requested"
                            ? "Decline"
                            : s.status === "available"
                              ? "Remove slot"
                              : "Cancel booking"}
                        </button>
                      ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {page === "Messages" && active && (
          <div className="athread">
            <aside>
              <label>
                Student conversation
                <select value={active} onChange={e => reply(e.target.value)}>
                  {threads.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.id}{" "}
                      {prefs.counts && t.unread ? "(" + t.unread + " unread)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              {threads
                .filter(t => t.last)
                .map(t => (
                  <button
                    key={t.id}
                    aria-pressed={active === t.id}
                    onClick={() => reply(t.id)}
                  >
                    {t.name} {t.unread ? " · " + t.unread + " unread" : ""}
                    <small>{t.last?.body.slice(0, 56)}</small>
                  </button>
                ))}
            </aside>
            <div>
              <h3>
                <MessageSquare size={18} />
                {name(active)} · {active}
              </h3>
              <div className="alog" key={active}>
                {!chat.some(m => m.student === active) && (
                  <p>Start a conversation with this student.</p>
                )}
                {chat
                  .filter(m => m.student === active)
                  .reverse()
                  .map(m => (
                    <article key={m.id} data-own={m.sender === "advisor"}>
                      <small>
                        {m.sender === "advisor" ? "You" : name(active)} ·{" "}
                        {stamp(m.created)} MYT
                      </small>
                      <p>{m.body}</p>
                      {!m.advisorRead && (
                        <button
                          onClick={() =>
                            act("read", m.id, undefined, "", undefined, active)
                          }
                        >
                          Mark as read
                        </button>
                      )}
                    </article>
                  ))}
                <div
                  ref={el => {
                    if (
                      el &&
                      el.parentElement &&
                      el.parentElement.dataset.latest !==
                        String(chat.find(m => m.student === active)?.id)
                    ) {
                      el.parentElement.dataset.latest = String(
                        chat.find(m => m.student === active)?.id
                      );
                      el.parentElement.scrollTop =
                        el.parentElement.scrollHeight;
                    }
                  }}
                />
              </div>
              <form
                onSubmit={e => {
                  e.preventDefault();
                  act(
                    "message",
                    undefined,
                    undefined,
                    draft,
                    undefined,
                    active
                  );
                }}
              >
                <textarea
                  aria-label="Reply to student"
                  value={draft}
                  onChange={e => write({ ...drafts, [active]: e.target.value })}
                  maxLength={1200}
                  placeholder="Write a reply…"
                />
                <button className="primary" disabled={!draft.trim()}>
                  <Send size={15} /> Send reply
                </button>
              </form>
            </div>
          </div>
        )}
        {page === "Inbox" &&
          messages.map(m => (
            <article key={m.id}>
              <strong>
                {name(m.student)} · {stamp(m.created)} MYT
              </strong>
              <p>
                {m.body.replace(
                  /Contact your advisor\.$/,
                  "Contact the student to arrange a review."
                )}
              </p>
              {!m.advisorRead && (
                <button
                  onClick={() =>
                    act("read", m.id, undefined, "", undefined, m.student)
                  }
                >
                  Mark as read
                </button>
              )}
              <button onClick={() => reply(m.student)}>Reply</button>
            </article>
          ))}
        {!messages.length && page === "Inbox" && <p>No updates yet.</p>}
      </fieldset>
    </section>
  );
}
