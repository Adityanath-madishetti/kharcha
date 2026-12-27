"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MessageCircleQuestion, Pause, Volume2 } from "lucide-react";
import type { AnswerLanguage, AskFacts } from "@/lib/ask";
import { MAX_QUESTION } from "@/lib/ask";
import { VoiceButton } from "./voice-button";
import { btn, inr } from "./ui";

// Ask before you buy: type or say the question → /api/ask works out the
// figures and Sarvam 105B words the answer in the question's language →
// /api/speak reads it out with Bulbul. Nothing is saved.

const EXAMPLES = ["Can I afford ₹3,000 headphones?", "ఈ నెల 2000 పెట్టి షూస్ కొనచ్చా?", "क्या मैं 5000 का फ़ोन ले सकता हूँ?"];

type Result = { question: string; lang: AnswerLanguage; facts: AskFacts; answer: string; fromModel: boolean };

const VERDICT = {
  fine: { label: "Yes", cls: "bg-mint text-mint-ink" },
  tight: { label: "Yes, but it's tight", cls: "bg-notice text-notice-ink" },
  over: { label: "Not this month", cls: "bg-danger text-white" },
  no_budget: { label: "Set a budget first", cls: "bg-sand text-ink" },
} as const;

const dayMonth = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export function AskBox() {
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false); // recording or transcribing
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [audio, setAudio] = useState<"none" | "loading" | "ready" | "playing" | "unavailable">("none");
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => player.current?.pause(), []);

  async function ask(q = question, language: string | null = null) {
    const text = q.trim();
    if (!text || asking) return;
    setAsking(true);
    setError(null);
    setResult(null);
    player.current?.pause();
    player.current = null;
    setAudio("none");
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: text, language }) });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "Kharcha couldn't answer just now. Try again in a moment.");
      setResult(body as Result);
      loadAudio(body as Result);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAsking(false);
    }
  }

  async function loadAudio(r: Result) {
    if (r.facts.verdict === "no_budget") return;
    setAudio("loading");
    try {
      const res = await fetch("/api/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: r.answer, lang: r.lang }) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.audio) return setAudio("unavailable");
      const el = new Audio(`data:audio/wav;base64,${body.audio}`);
      el.onended = () => setAudio("ready");
      el.onpause = () => setAudio((s) => (s === "playing" ? "ready" : s));
      player.current = el;
      setAudio("ready");
      // Read it out straight away where the browser allows; otherwise the button does.
      el.play().then(() => setAudio("playing")).catch(() => {});
    } catch {
      setAudio("unavailable");
    }
  }

  function toggle() {
    const el = player.current;
    if (!el) return;
    if (audio === "playing") return el.pause();
    el.currentTime = 0;
    el.play().then(() => setAudio("playing")).catch(() => setAudio("ready"));
  }

  if (result) {
    const f = result.facts;
    const v = VERDICT[f.verdict];
    return (
      <section aria-label="Kharcha's answer" className="flex flex-col gap-3">
        <p className="text-[15px] leading-snug text-muted-ink">
          You asked <q className="font-semibold text-ink">{result.question}</q>
        </p>
        <div className="flex flex-col gap-3 rounded-[20px] border-2 border-ink bg-white p-4 shadow-khata">
          <span className={`self-start rounded-full px-3 py-1 text-[15px] font-extrabold ${v.cls}`}>{v.label}</span>
          <p lang={result.lang.slice(0, 2)} className="text-[19px] leading-snug font-semibold text-ink">{result.answer}</p>
          {audio !== "none" && audio !== "unavailable" && (
            <button type="button" onClick={toggle} disabled={audio === "loading"} className="inline-flex h-11 items-center gap-2 self-start rounded-full border-2 border-plum px-4 text-[15px] font-extrabold text-plum hover:bg-blush/40 disabled:opacity-60">
              {audio === "playing" ? <Pause className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
              {audio === "loading" ? "Getting the voice…" : audio === "playing" ? "Pause" : "Hear it"}
            </button>
          )}
          {f.verdict === "no_budget" ? (
            <Link href="/" className={btn.outline}>Set this month&apos;s budget</Link>
          ) : (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 border-t-2 border-dashed border-line pt-3 text-[15px]">
              <dt className="text-muted-ink">Price</dt>
              <dd className="text-right font-bold tabular-nums">{inr(f.amount)}</dd>
              <dt className="text-muted-ink">Left to spend</dt>
              <dd className="text-right font-bold tabular-nums">
                {inr(f.left)} <span className="text-faint-ink">→</span>{" "}
                <span className={f.leftAfter! < 0 ? "text-danger" : ""}>{f.leftAfter! < 0 ? `${inr(f.short)} short` : inr(f.leftAfter)}</span>
              </dd>
              {f.perDay != null && (
                <>
                  <dt className="text-muted-ink">A day, {f.daysLeft} days left</dt>
                  <dd className="text-right font-bold tabular-nums">
                    {inr(f.perDay)} <span className="text-faint-ink">→</span> {f.perDayAfter != null ? inr(f.perDayAfter) : <span className="text-danger">₹0</span>}
                  </dd>
                </>
              )}
              {(f.upcoming.length > 0 || f.goals.length > 0) && (
                <>
                  <dt className="col-span-2 pt-1.5 text-[13px] font-bold text-muted-ink">Already taken out of left to spend</dt>
                  {f.upcoming.map((u, i) => (
                    <FactRow key={`u${i}`} label={`${u.label}${u.date ? `, ${dayMonth(u.date)}` : ""}`} amount={u.amount} />
                  ))}
                  {f.goals.map((g, i) => (
                    <FactRow key={`g${i}`} label={`${g.label} (goal)`} amount={g.perMonth} />
                  ))}
                </>
              )}
            </dl>
          )}
          <p className="text-[12px] text-faint-ink">
            Figures from your khata and Knows you.{result.fromModel ? " Sarvam 105B wrote the words." : ""}
          </p>
        </div>
        <button type="button" onClick={() => { player.current?.pause(); setResult(null); setQuestion(""); }} className={btn.outline}>
          Ask something else
        </button>
      </section>
    );
  }

  return (
    <section aria-label="Ask Kharcha" className="flex flex-col gap-2.5 rounded-[20px] border-2 border-ink bg-white p-3.5 shadow-khata">
      <label htmlFor="ask-text" className="text-[19px] leading-tight font-extrabold text-plum">
        Thinking of buying something?
      </label>
      <p id="ask-hint" className="text-[14px] leading-snug text-muted-ink">
        Ask with the price, typed or spoken, in any language. Kharcha checks it against your budget, payments and goals.
      </p>
      <textarea
        id="ask-text"
        value={question}
        onChange={(e) => { setQuestion(e.target.value); if (error) setError(null); }}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } }}
        maxLength={MAX_QUESTION}
        rows={2}
        aria-describedby="ask-hint"
        placeholder="Can I afford ₹3,000 headphones?"
        disabled={asking || listening}
        className="w-full resize-none rounded-[14px] border-2 border-ink bg-cream px-3.5 py-3 text-[17px] leading-snug font-medium text-ink outline-none placeholder:text-pale focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-70"
      />
      {!question && !listening && (
        <div className="flex flex-wrap gap-1.5" aria-label="Examples">
          {EXAMPLES.map((ex) => (
            <button key={ex} type="button" onClick={() => setQuestion(ex)} className="min-h-9 rounded-full border-[1.5px] border-edge bg-cream px-3 text-left text-[14px] font-semibold text-ink-soft hover:border-ink">
              {ex}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
      <VoiceButton
        label="Ask by voice"
        disabled={asking}
        onBusy={setListening}
        onError={setError}
        onText={(text, language) => { setQuestion(text.slice(0, MAX_QUESTION)); ask(text.slice(0, MAX_QUESTION), language); }}
      />
      <button type="button" onClick={() => ask()} disabled={asking || listening || !question.trim()} className={btn.primary}>
        <MessageCircleQuestion className="size-5" aria-hidden="true" />
        {asking ? "Checking…" : "Ask Kharcha"}
      </button>
      {asking && <p role="status" className="text-center text-[14px] text-muted-ink">Checking your budget, payments and goals…</p>}
    </section>
  );
}

function FactRow({ label, amount }: { label: string; amount: number }) {
  return (
    <>
      <dt className="truncate text-ink-soft">{label}</dt>
      <dd className="text-right font-semibold tabular-nums text-ink-soft">{inr(amount)}</dd>
    </>
  );
}
