import { useAuth } from "@clerk/react";
import { useState } from "react";
import { readEvents } from "@shared/assistantStream";
import Markdown from "react-markdown";

export function ForecastExplanation({
  week,
  figures,
  simulation = false,
  demo,
  academic = false,
  buttonLabel,
}: {
  week: number;
  figures: string[];
  simulation?: boolean;
  demo?: number;
  academic?: boolean;
  buttonLabel?: string;
}) {
  const { getToken } = useAuth();
  const [pending, setPending] = useState(false);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  if (!figures.length) return null;
  async function explain() {
    setPending(true);
    setError("");
    setAnswer("");
    try {
      const token = await getToken();
      const question = academic
        ? [
            "Explain this weekly academic estimate using only the supplied facts. Distinguish a research estimate from grades or exam decisions. Explain the change, the two-week review state, and two practical next steps. Model inputs and changes are associations, not causes. Do not claim the system predicts dropout or exam barring.",
          ].join(" ")
        : [
            "Explain week " +
              week +
              " of " +
              (simulation
                ? "a fictional attendance lab. Projected final attendance uses the last three available weeks. Best case assumes attending every remaining hour."
                : "my weekly attendance reports. The next-week forecast averages up to three consecutive reports."),
            "The guide is 80%. Explain any two-week warning and give two practical next steps. No official decisions.",
          ].join(" ");
      const response = await fetch(
        "/api/assistant/chat?role=student" + (demo ? "&demo=" + demo : ""),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify({ question, includeRecords: false, explanation:{kind:academic?"academic":"attendance",week,figures} }),
        }
      );
      if (!response.ok) {
        const failure=await response.json().catch(()=>null);
        if(failure?.code==="AI_CREDITS_UNAVAILABLE") {
          setError("AI explanations are temporarily unavailable because the portal’s AI credits have run out. Your calculated guidance is still available."); return;
        }
        throw new Error("Unavailable");
      }
      if (!response.body) throw new Error("Unavailable");
      let result = "",
        done = false;
      for await (const event of readEvents(response.body)) {
        if (event.type === "error") throw new Error("Interrupted");
        if (event.type === "delta") result += event.text;
        if (event.type === "done") done = true;
      }
      if (!done || !result.trim()) throw new Error("Incomplete");
      setAnswer(result);
    } catch {
      setError(
        "AI is unavailable. Use the calculated guidance above or try again later."
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div>
      <button type="button" disabled={pending} onClick={explain}>
        {pending
          ? "Preparing explanation…"
          : (buttonLabel ?? "Explain these figures with AI")}
      </button>
      <small>
        Sends these{" "}
        {demo ? "simulated academic and attendance" : "academic and attendance"}{" "}
        figures to the assistant and saves the response in your chat history.
      </small>
      {error && <p role="status">{error}</p>}
      {answer && (
        <div aria-live="polite">
          <Markdown>{answer}</Markdown>
        </div>
      )}
    </div>
  );
}
