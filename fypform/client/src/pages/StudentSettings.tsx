import { useState } from "react";
import { useDesktopPageMotion } from "@/hooks/useDesktopPageMotion";
import { useUser, useClerk } from "@clerk/react";
import {
  UserRound,
  ShieldCheck,
  Bell,
  Monitor,
  ArrowUpRight,
  Check,
  LogOut,
  Eye,
  EyeOff,
} from "lucide-react";
import type { CurrentSemester } from "@shared/studentPortal";
import { initialPrefs } from "./StudentTools";
import "./student-settings.css";
type Prefs = typeof initialPrefs;
const tabs = ["Account", "Privacy", "Notifications", "Display"];
const icons = [UserRound, ShieldCheck, Bell, Monitor];
export function StudentSettings({
  id,
  current,
  demo,
  prefs,
  change,
  advisor,
  edit,
  openSharing,
}: {
  id: string;
  current?: CurrentSemester | null;
  demo: boolean;
  prefs: Prefs;
  change: (p: Prefs) => void;
  advisor?: string | null;
  edit: () => void;
  openSharing: () => void;
}) {
  const { user } = useUser(),
    clerk = useClerk();
  const [page, view] = useState("Account"),
    [status, tell] = useState(""),
    [visible, reveal] = useState(false),
    [reset, ask] = useState(false);
  const motionScope = useDesktopPageMotion(page, prefs.reduced);
  const name = current?.fullName || user?.fullName || "Student";
  const email = user?.primaryEmailAddress;
  function save(next: Prefs) {
    change(next);
    ask(false);
    try {
      localStorage.setItem("portal-display:" + id, JSON.stringify(next));
      tell("Saved on this device.");
    } catch {
      tell("Storage unavailable. Changes apply for this session only.");
    }
  }
  function toggle(key: keyof Prefs, label: string, detail: string) {
    return (
      <label className="sp-row">
        <span>
          <strong>{label}</strong>
          <p>{detail}</p>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          checked={prefs[key]}
          onChange={() => save({ ...prefs, [key]: !prefs[key] })}
        />
      </label>
    );
  }
  return (
    <div className="spref">
      <header>
        <span className="sp-avatar">
          {name
            .split(/\s+/)
            .slice(0, 2)
            .map(w => w[0])
            .join("")}
        </span>
        <div>
          <small>
            {demo ? "Practice profile" : "Student profile"} ·{" "}
            {current?.studentId}
          </small>
          <h1>{name}</h1>
          <span>{current?.programme}</span><small>Country of origin · {current?.country||"Unreported"}</small>
        </div>
        <button onClick={edit}>
          {demo ? "Edit practice details" : "Edit semester details"}{" "}
          <ArrowUpRight size={16} />
        </button>
      </header>
      <div className="sp-layout">
        <nav aria-label="Profile and settings">
          {tabs.map((t, i) => {
            const Icon = icons[i];
            return (
              <button
                key={t}
                aria-current={page === t ? "page" : undefined}
                onClick={() => {
                  view(t);
                  tell("");
                  ask(false);
                  reveal(false);
                }}
              >
                <Icon size={18} />
                {t}
              </button>
            );
          })}
        </nav>
        <div className="sp-content" ref={motionScope}>
          {page === "Account" ? (
            <>
              <section>
                <h3>Academic profile</h3>
                <dl>
                  {[
                    ["School", current?.school],
                    ["Intake", current?.intakeYear],
                    ["Current semester", current?.semester],
                    ["Academic session", current?.academicSession],
                    ["Assigned advisor", advisor],
                    ["Preferred name", current?.preferredName || name],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || "Not recorded"}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section>
                <h3>Sign-in & security</h3>
                {demo && (
                  <p>
                    These controls manage your own Clerk account. The practice
                    student above has no separate login.
                  </p>
                )}
                <div className="sp-row">
                  <span>
                    <strong>
                      {visible ? email?.emailAddress : "••••••••@••••••"}
                    </strong>
                    <p>
                      {email?.verification.status === "verified"
                        ? "Verified email"
                        : "Check email verification in Clerk"}
                    </p>
                  </span>
                  <button onClick={() => reveal(!visible)}>
                    {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                    {visible ? "Hide" : "Reveal"}
                  </button>
                </div>
                <div className="sp-actions">
                  <button
                    className="sp-primary"
                    onClick={() => clerk.openUserProfile()}
                  >
                    Manage profile and security <ArrowUpRight size={16} />
                  </button>
                  <button
                    onClick={() => void clerk.signOut({ redirectUrl: "/" })}
                  >
                    <LogOut size={16} />
                    Sign out
                  </button>
                </div>
              </section>
            </>
          ) : (
            <>
              <section>
                <h3>{page}</h3>
                {page === "Privacy" && (
                  <>
                    {toggle(
                      "previews",
                      "Hide notification details",
                      "Show generic reminders in the top bell. Full updates stay in My Advisor."
                    )}
                    {toggle(
                      "lockRecords",
                      "Lock copilot record access",
                      "Prevent attaching your academic records to copilot chat. When unlocked, you still choose whether to include them."
                    )}
                    <div className="sp-row">
                      <span>
                        <strong>Advisor access</strong>
                        <p>
                          {advisor || "Your assigned advisor"} can review
                          academic progress and support requests. Choose which
                          achievements to share in your collection.
                        </p>
                      </span>
                    </div>
                    <button onClick={openSharing}>
                      Manage achievement sharing <ArrowUpRight size={16} />
                    </button>
                  </>
                )}
                {page === "Notifications" && (
                  <>
                    <p>
                      Choose what appears in the notification bell. All
                      conversations and bookings stay available in My Advisor.
                    </p>
                    {toggle(
                      "updates",
                      "Advisor messages",
                      demo
                        ? "Show unread messages from your practice advisor."
                        : "Show new messages and support replies."
                    )}
                    {toggle(
                      "bookings",
                      "Appointment updates",
                      "Show meeting requests, confirmations, cancellations and other changes."
                    )}
                    <div className="sp-row">
                      <span>
                        <strong>Attendance & recovery</strong>
                        <p>
                          Weekly alerts remain visible so you can act on
                          changes.
                        </p>
                      </span>
                      <small>Always on</small>
                    </div>
                  </>
                )}
                {page === "Display" && (
                  <>
                    {toggle(
                      "large",
                      "Larger text",
                      "Increase reading and control text in the dashboard."
                    )}
                    {toggle(
                      "contrast",
                      "Stronger contrast",
                      "Emphasize supporting text and labels."
                    )}
                    {toggle(
                      "reduced",
                      "Reduce motion",
                      "Disable dashboard CSS animations and transitions."
                    )}
                    <div className="sp-preview">
                      <small>Reading preview</small>
                      <p>
                        Your next meeting and shared actions are in My Advisor.
                      </p>
                    </div>
                  </>
                )}
              </section>
              <section>
                <strong>On this device</strong>
                <p>
                  Preferences apply to{" "}
                  {demo ? "this practice student" : "your profile"} in this
                  browser. They do not change emails or your academic record.
                </p>
                <div className="sp-actions">
                  {reset ? (
                    <>
                      <button onClick={() => ask(false)}>
                        Keep preferences
                      </button>
                      <button
                        onClick={() =>
                          save({
                            ...initialPrefs,
                            lockRecords: prefs.lockRecords,
                            previews: prefs.previews,
                          })
                        }
                      >
                        Reset display and notifications
                      </button>
                    </>
                  ) : (
                    <button onClick={() => ask(true)}>
                      Restore display and notification defaults
                    </button>
                  )}
                </div>
              </section>
            </>
          )}
          <div role="status">
            {status && (
              <>
                <Check size={16} />
                {status}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
