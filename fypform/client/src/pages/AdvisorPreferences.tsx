import {
  createContext,
  useContext,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { useUser, useClerk } from "@clerk/react";
import {
  Settings,
  UserRound,
  ShieldCheck,
  Bell,
  X,
  ExternalLink,
} from "lucide-react";
import "./advisor-preferences.css";

import { defaults, readPreferences } from "@shared/advisorPreferences";
const Preferences = createContext(defaults);
export function useAdvisorPreferences() {
  return useContext(Preferences);
}
export function AdvisorPreferences({
  onDismiss,
  advisor,
  count,
  children,
  editor,
}: {
  onDismiss: () => void;
  advisor: { id: string; name: string; displayName?: string | null };
  count: number;
  children: ReactNode;
  editor: ReactNode;
}) {
  const { user } = useUser();
  const clerk = useClerk();
  const key = "aiu-advisor-preferences:" + user?.id + ":" + advisor.id;
  const [prefs, set] = useState(() => {
    try {
      return readPreferences(localStorage.getItem(key));
    } catch {
      return { ...defaults };
    }
  });
  const [page, choose] = useState("Account");
  const [notice, tell] = useState("");
  const [shown, reveal] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  function save(next: typeof defaults) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      tell("Saved in this browser.");
    } catch {
      tell("Applied for this session only.");
    }
  }
  function toggle(k: keyof typeof defaults, title: string, detail: string) {
    return (
      <label className="ap-line">
        <span>
          <strong>{title}</strong>
          <small>{detail}</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label={title}
          checked={prefs[k]}
          onChange={event => {
            save({ ...prefs, [k]: event.target.checked });
          }}
        />
      </label>
    );
  }
  const email = user?.primaryEmailAddress;
  return (
    <Preferences.Provider value={prefs}>
      <div className="ap-launch">
        <button
          onClick={() => {
            choose("Account");
            tell("");
            dialog.current?.showModal();
          }}
        >
          <Settings size={17} /> Profile & settings
        </button>
      </div>
      <dialog
        className="ap-dialog"
        ref={dialog}
        aria-labelledby="ap-title"
        onClose={() => {
          reveal(false);
          onDismiss();
        }}
      >
        <header>
          <div>
            <small>Advisor workspace</small>
            <h2 id="ap-title">Profile & settings</h2>
          </div>
          <button
            aria-label="Close settings"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </header>
        <nav aria-label="Advisor preferences">
          {(
            [
              ["Account", UserRound],
              ["Privacy", ShieldCheck],
              ["Notifications", Bell],
            ] as const
          ).map(([label, Icon]) => (
            <button
              key={label}
              aria-pressed={page === label}
              onClick={() => {
                choose(label);
                tell("");
                reveal(false);
              }}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>
        {page === "Account" && (
          <>
            <div className="ap-line">
              <span>
                <strong>{advisor.name}</strong>
                <small>
                  {advisor.id.startsWith("demo-cfgs-")
                    ? "Demo advisor"
                    : "Assigned advisor"}{" "}
                  · {count} assigned students
                </small>
              </span>
            </div>
            {editor}
            <div className="ap-line">
              <span>
                <strong>
                  {shown ? email?.emailAddress : "••••••••@••••••"}
                </strong>
                <small>
                  Clerk sign-in ·{" "}
                  {email?.verification.status === "verified"
                    ? "Verified email"
                    : "Check verification in Clerk"}
                </small>
              </span>
              <button onClick={() => reveal(!shown)}>
                {shown ? "Hide email" : "Reveal email"}
              </button>
            </div>
            <button
              onClick={() => {
                dialog.current?.close();
                clerk.openUserProfile();
              }}
            >
              Manage account and security <ExternalLink size={16} />
            </button>
          </>
        )}
        {page === "Privacy" && (
          <>
            {toggle(
              "hidden",
              "Hide alert previews",
              "Hide student names and update text in the dashboard alert list while presenting. Roster, inbox and individual records stay visible."
            )}
            <h3>Meeting privacy</h3>
            <p>
              Meeting notes are private to advisors. Select “Share the follow-up
              with the student” when saving a meeting to share its action and
              due date.
            </p>
          </>
        )}
        {page === "Notifications" && (
          <>
            <p>
              Choose which unread updates appear in dashboard Alerts. The full
              inbox keeps every update. Weekly review flags still affect
              priority.
            </p>
            {toggle(
              "message",
              "Student messages",
              "Show incoming student messages."
            )}
            {toggle(
              "booking",
              "Appointment updates",
              "Include requests and booking changes."
            )}
            {toggle(
              "weekly",
              "Weekly alerts",
              "Include attendance, prediction and recovery updates."
            )}
            {toggle(
              "counts",
              "Unread counts",
              "Display unread totals beside Messages and Inbox."
            )}
          </>
        )}
        {page==="Notifications" && <button
          disabled={prefs.message && prefs.booking && prefs.weekly && prefs.counts}
          onClick={()=>save({...defaults,hidden:prefs.hidden})}
        >Restore notification defaults</button>}
        <footer>
          <span role="status">{notice}</span>
          <small>
            Privacy and alert preferences apply to this advisor in this browser.
          </small>
        </footer>
      </dialog>
      {children}
    </Preferences.Provider>
  );
}
