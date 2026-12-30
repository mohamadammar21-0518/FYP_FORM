import { useSignIn, useSignUp } from "@clerk/react";
import { useEffect, useRef, useState } from "react";

export default function StudentEmailAccess({
  mode,
  audience = "student",
  inlineTitle,
  onClose,
}: {
  mode: "sign-in" | "sign-up";
  audience?: "student" | "staff";
  inlineTitle?: string;
  onClose: () => void;
}) {
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const dialog = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const registration = mode === "sign-up";
  useEffect(() => {
    if (!inlineTitle) dialog.current?.showModal();
  }, [inlineTitle]);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!codeSent) {
        const started = registration
          ? await signUp.create({ emailAddress: email.trim() })
          : await signIn.create({ identifier: email.trim() });
        if (started.error) throw new Error(started.error.message);
        const sent = registration
          ? await signUp.verifications.sendEmailCode()
          : await signIn.emailCode.sendCode({ emailAddress: email.trim() });
        if (sent.error) throw new Error(sent.error.message);
        setCodeSent(true);
        return;
      }

      const verified = registration
        ? await signUp.verifications.verifyEmailCode({ code: code.trim() })
        : await signIn.emailCode.verifyCode({ code: code.trim() });
      if (verified.error) throw new Error(verified.error.message);
      const attempt = registration ? signUp : signIn;
      if (attempt.status !== "complete") {
        throw new Error("Clerk requires another step for this account. Check the email-code settings for the portal.");
      }
      const finalized = await attempt.finalize();
      if (finalized.error) throw new Error(finalized.error.message);
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not continue. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const content = (
    <>
      <h2 id="portal-email-heading">{codeSent ? "Check your email" : inlineTitle ?? (registration ? "Create student account" : "Sign in with email")}</h2>
      <p>{codeSent ? "Enter the verification code sent to your email." : inlineTitle ? "We’ll email a one-time code to your authorized account." : "Use your university email address."}</p>
      <form onSubmit={event => { event.preventDefault(); void submit(); }}>
        {codeSent ? (
          <label>Verification code
            <input autoFocus required inputMode="numeric" autoComplete="one-time-code"
              value={code} onChange={event => setCode(event.target.value)} />
          </label>
        ) : (
          <label>{inlineTitle ? "University email" : audience === "staff" ? "Staff email" : "Student email"}
            <input autoFocus={!inlineTitle} required type="email" autoComplete="email"
              value={email} onChange={event => setEmail(event.target.value)} />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="portal-email-actions">
          <button className="portal-signin-link" disabled={busy}>
            {busy ? "Please wait…" : codeSent ? "Verify code" : "Send email code"}
          </button>
          {codeSent && <button type="button" disabled={busy} onClick={() => {
            setCodeSent(false);
            setCode("");
            setError("");
          }}>Use another email</button>}
          {!inlineTitle && <button type="button" onClick={() => dialog.current?.close()}>Close</button>}
        </div>
      </form>
      {registration && <div id="clerk-captcha" />}
    </>
  );
  return inlineTitle ? (
    <section className="portal-email-dialog portal-inline-access" id="advisor-sign-in" aria-labelledby="portal-email-heading">{content}</section>
  ) : (
    <dialog ref={dialog} className="portal-access portal-email-dialog" onClose={onClose} aria-labelledby="portal-email-heading">{content}</dialog>
  );
}
