"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MessageCircleQuestion, Pause, Pencil, Volume2 } from "lucide-react";
import type { AnswerLanguage, AskFacts } from "@/lib/ask";
import { capBroken, MAX_QUESTION } from "@/lib/ask";
import { CATEGORIES } from "@/lib/categories";
import { habitLine } from "@/lib/habits";
import type { Price } from "@/lib/price";
import { parseRupees } from "@/lib/budget";
import { VoiceButton } from "./voice-button";
import { btn, inr } from "./ui";
import { T, useLang } from "./lang";
import { withMine } from "@/lib/i18n/examples";
import type { UiLang } from "@/lib/i18n/languages";

// Ask before you buy: type or say the question → /api/ask works out the
// figures and Sarvam 105B words the answer in the question's language →
// /api/speak reads it out with Bulbul. Nothing is saved.
// The price is always visible and one tap from being corrected; when Kharcha
// read it from words, or its two readers disagreed, the card says so (D34).

const EXAMPLES = ["Can I afford ₹3,000 headphones?", "ఈ నెల 2000 పెట్టి షూస్ కొనచ్చా?", "क्या मैं 5000 का फ़ोन ले सकता हूँ?"];

type Said = { lang: AnswerLanguage; text: string };
type Result = {
  question: string; lang: AnswerLanguage; facts: AskFacts; answer: string; fromModel: boolean; price: Price; daily?: boolean;
  also?: { lang: AnswerLanguage; answer: string } | null; // the same answer in the second language (D43)
  voice?: Said | null; // the one to read aloud
};
type Extra = { times?: number; category?: string | null };

const VERDICT = {
  fine: { label: "Yes", cls: "bg-mint text-mint-ink" },
  tight: { label: "Yes, but it's tight", cls: "bg-notice text-notice-ink" },
  over: { label: "Not this month", cls: "bg-danger text-white" },
  no_budget: { label: "Set a budget first", cls: "bg-sand text-ink" },
  cap: { label: "Yes, but over your limit", cls: "bg-notice text-notice-ink" },
} as const;

const dayMonth = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export function AskBox() {
  const examples = withMine(EXAMPLES, EXAMPLES[0], useLang(), 3);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false); // recording or transcribing
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [audio, setAudio] = useState<"none" | "loading" | "ready" | "playing" | "unavailable">("none");
  const player = useRef<HTMLAudioElement | null>(null);
  const spokenIn = useRef<string | null>(null); // language Saaras heard, kept for re-asks
  const [missing, setMissing] = useState<{ suggestion: number | null } | null>(null); // no price found
  const [editing, setEditing] = useState(false);
  const askId = useRef(0); // the newest ask; older answers' voices are dropped

  useEffect(() => () => player.current?.pause(), []);

  // amount: a price the user typed or picked, which replaces Kharcha's reading.
  async function ask(q = question, language: string | null = spokenIn.current, amount?: number, extra: Extra = {}) {
    const text = q.trim();
    if (!text || asking) return;
    spokenIn.current = language;
    askId.current++;
    setQuestion(text);
    setAsking(true);
    setError(null);
    setMissing(null);
    setEditing(false);
    setResult(null);
    player.current?.pause();
    player.current = null;
    setAudio("none");
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: text, language, amount, ...extra }) });
      const body = await res.json().catch(() => null);
      if (res.status === 422 && body?.needsAmount) {
        setMissing({ suggestion: typeof body.suggestion === "number" ? body.suggestion : null });
        throw new Error(body.error);
      }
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
    const say: Said | null = r.voice === undefined ? { lang: r.lang, text: r.answer } : r.voice;
    if (!say) return;
    const id = askId.current;
    setAudio("loading");
    try {
      const res = await fetch("/api/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: say.text, lang: say.lang }) });
      const body = await res.json().catch(() => null);
      if (id !== askId.current) return; // asked again meanwhile: this voice is for an old answer
      if (!res.ok || !body?.audio) return setAudio("unavailable");
      player.current?.pause();
      const el = new Audio(`data:audio/wav;base64,${body.audio}`);
      el.onended = () => setAudio("ready");
      el.onpause = () => setAudio((s) => (s === "playing" ? "ready" : s));
      player.current = el;
      setAudio("ready");
      // Read it out straight away where the browser allows; otherwise the button does.
      el.play().then(() => setAudio("playing")).catch(() => {});
    } catch {
      if (id === askId.current) setAudio("unavailable");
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
    const v = VERDICT[capBroken(f) ? "cap" : f.verdict];
    // The badge's second language is the answer's: a Hindi question gets a Hindi badge.
    const badgeLang = (result.lang !== "en-IN" ? result.lang : result.also?.lang) as UiLang | undefined;
    // Ask again with one thing changed, keeping the user's other choices.
    const reask = (patch: { amount?: number } & Extra) =>
      ask(result.question, spokenIn.current, patch.amount ?? (result.price.source === "user" ? f.unit : undefined), {
        times: patch.times ?? f.times,
        category: patch.category !== undefined ? patch.category : f.category,
      });
    return (
      <section aria-label="Kharcha's answer" className="flex flex-col gap-3">
        <p className="text-[15px] leading-snug text-muted-ink">
          You asked <q className="font-semibold text-ink">{result.question}</q>
        </p>
        <div className="flex flex-col gap-3 rounded-[20px] border-2 border-ink bg-white p-4 shadow-khata">
          <span className={`self-start rounded-full px-3 py-1 text-[15px] font-extrabold ${v.cls}`}><T inline lang={badgeLang}>{v.label}</T></span>
          <p lang={result.lang.slice(0, 2)} className="text-[19px] leading-snug font-semibold text-ink">{result.answer}</p>
          {result.also && (
            <p lang={result.also.lang.slice(0, 2)} className="border-t-[1.5px] border-dashed border-line pt-3 text-[17px] leading-snug font-semibold text-ink-soft">
              {result.also.answer}
            </p>
          )}
          {audio !== "none" && audio !== "unavailable" && (
            <button type="button" onClick={toggle} disabled={audio === "loading"} className="inline-flex h-11 items-center gap-2 self-start rounded-full border-2 border-plum px-4 text-[15px] font-extrabold text-plum hover:bg-blush/40 disabled:opacity-60">
              {audio === "playing" ? <Pause className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
              {audio === "loading" ? "Getting the voice…" : audio === "playing" ? "Pause" : <span><T inline>Hear it</T></span>}
            </button>
          )}
          <PriceNote price={result.price} amount={f.unit} onPick={(n) => reask({ amount: n })} />
          {result.daily && f.times === 1 && f.daysLeft > 1 && f.verdict !== "no_budget" && (
            <div className="flex flex-col gap-2 rounded-[12px] bg-notice px-3 py-2.5 text-[14px] leading-snug text-notice-ink">
              <p>That sounds like every day. Kharcha checked it once.</p>
              <button type="button" onClick={() => reask({ times: f.daysLeft })} className="self-start rounded-full border-2 border-notice-ink/60 bg-white px-3 py-1 font-extrabold hover:border-notice-ink">
                Every day for the {f.daysLeft} days left ({inr(f.unit)} × {f.daysLeft})
              </button>
            </div>
          )}
          {f.verdict === "no_budget" ? (
            <Link href="/" className={btn.outline}>Set this month&apos;s budget</Link>
          ) : (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 border-t-2 border-dashed border-line pt-3 text-[15px]">
              <dt className="self-center text-muted-ink">Price</dt>
              <dd className="text-right">
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label={`Price ${inr(f.amount)}. Change it`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-[1.5px] border-edge px-2.5 font-bold tabular-nums hover:border-ink"
                >
                  {inr(f.unit)} <Pencil className="size-3.5 text-plum" aria-hidden="true" />
                </button>
              </dd>
              {f.times > 1 && (
                <>
                  <dt className="self-center text-muted-ink">{f.times} times</dt>
                  <dd className="flex items-center justify-end gap-2 text-right font-bold tabular-nums">
                    <button type="button" onClick={() => reask({ times: 1 })} className="inline-flex min-h-9 items-center px-1 text-[13px] font-bold text-plum underline underline-offset-2">Just once</button>
                    {inr(f.amount)}
                  </dd>
                </>
              )}
              <dt className="self-center text-muted-ink"><label htmlFor="ask-cat">Counted as</label></dt>
              <dd className="text-right">
                <select
                  id="ask-cat"
                  value={f.category ?? ""}
                  onChange={(e) => reask({ category: e.target.value || null })}
                  className="min-h-9 max-w-[11rem] rounded-full border-[1.5px] border-edge bg-white px-2.5 text-[15px] font-bold text-ink hover:border-ink"
                >
                  {!f.category && <option value="">Not sure</option>}
                  {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </dd>
              {f.cap && (
                <>
                  <dt className="text-muted-ink">{f.cap.label} limit {inr(f.cap.limit)}</dt>
                  <dd className="text-right font-bold tabular-nums">
                    {f.cap.leftBefore < 0 ? <span className="text-danger">{inr(-f.cap.leftBefore)} over</span> : <>{inr(f.cap.leftBefore)} left</>}{" "}
                    <span className="text-faint-ink">→</span>{" "}
                    {f.cap.over != null ? <span className="text-danger">{inr(f.cap.over)} over</span> : <>{inr(f.cap.leftAfter)} left</>}
                  </dd>
                </>
              )}
              {f.habit && (
                <p className="col-span-2 rounded-[10px] bg-notice px-3 py-2 text-[14px] leading-snug font-medium text-notice-ink">{habitLine(f.habit)}</p>
              )}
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
          {editing && (
            <PriceInput label="The right price" initial={f.unit} onSubmit={(n) => reask({ amount: n })} onCancel={() => setEditing(false)} />
          )}
          <p className="text-[12px] text-faint-ink">
            Figures from your khata and Knows you.{result.fromModel ? " Sarvam 105B wrote the words." : ""}
          </p>
        </div>
        <button type="button" onClick={() => { askId.current++; player.current?.pause(); setResult(null); setQuestion(""); }} className={btn.outline}>
          <span><T inline>Ask something else</T></span>
        </button>
      </section>
    );
  }

  return (
    <section aria-label="Ask Kharcha" className="flex flex-col gap-2.5 rounded-[20px] border-2 border-ink bg-white p-3.5 shadow-khata">
      <label htmlFor="ask-text" className="text-[19px] leading-tight font-extrabold text-plum">
        <T>Thinking of buying something?</T>
      </label>
      <p id="ask-hint" className="text-[14px] leading-snug text-muted-ink">
        Ask with the price, typed or spoken, in any language. Kharcha checks it against your budget, payments and goals.
      </p>
      <textarea
        id="ask-text"
        value={question}
        onChange={(e) => { setQuestion(e.target.value); if (error) setError(null); if (missing) setMissing(null); }}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(question, null); } }}
        maxLength={MAX_QUESTION}
        rows={2}
        aria-describedby="ask-hint"
        placeholder="Can I afford ₹3,000 headphones?"
        disabled={asking || listening}
        className="w-full resize-none rounded-[14px] border-2 border-ink bg-cream px-3.5 py-3 text-[17px] leading-snug font-medium text-ink outline-none placeholder:text-pale focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-70"
      />
      {!question && !listening && (
        <div className="flex flex-wrap gap-1.5" aria-label="Examples">
          {examples.map((ex) => (
            <button key={ex} type="button" onClick={() => setQuestion(ex)} className="min-h-9 rounded-full border-[1.5px] border-edge bg-cream px-3 text-left text-[14px] font-semibold text-ink-soft hover:border-ink">
              {ex}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
      {missing && !asking && (
        <div className="flex flex-col gap-2">
          {missing.suggestion != null && (
            <button type="button" onClick={() => ask(question, spokenIn.current, missing.suggestion!)} className="self-start rounded-full border-2 border-plum px-3 py-1.5 text-[15px] font-extrabold text-plum hover:bg-blush/40">
              Did you mean {inr(missing.suggestion)}?
            </button>
          )}
          <PriceInput label="What does it cost?" onSubmit={(n) => ask(question, spokenIn.current, n)} />
        </div>
      )}
      <VoiceButton
        label="Ask by voice"
        disabled={asking}
        onBusy={setListening}
        onError={setError}
        onText={(text, language) => { setQuestion(text.slice(0, MAX_QUESTION)); ask(text.slice(0, MAX_QUESTION), language); }}
      />
      <button type="button" onClick={() => ask(question, null)} disabled={asking || listening || !question.trim()} className={btn.primary}>
        <MessageCircleQuestion className="size-5" aria-hidden="true" />
        {asking ? "Checking…" : <span><T inline>Ask Kharcha</T></span>}
      </button>
      {asking && <p role="status" className="text-center text-[14px] text-muted-ink">Checking your budget, payments and goals…</p>}
    </section>
  );
}

// How the price was read, shown only when it deserves a second look.
function PriceNote({ price, amount, onPick }: { price: Price; amount: number; onPick: (n: number) => void }) {
  if (price.source === "user") return <p className="text-[14px] text-muted-ink">Using the price you chose.</p>;
  if (!price.check) return null;
  return (
    <div className="flex flex-col gap-2 rounded-[12px] bg-notice px-3 py-2.5 text-[14px] leading-snug text-notice-ink">
      <p>
        Read the price as <b>{inr(amount)}</b>
        {price.quote ? <> from <q className="font-semibold">{price.quote}</q></> : null}. Not right? Tap the price below.
      </p>
      {price.alt != null && (
        <button type="button" onClick={() => onPick(price.alt!)} className="self-start rounded-full border-2 border-notice-ink/60 bg-white px-3 py-1 font-extrabold hover:border-notice-ink">
          Meant {inr(price.alt)}?
        </button>
      )}
    </div>
  );
}

// Type the price: replaces whatever Kharcha read from the question.
function PriceInput({ label, initial, onSubmit, onCancel }: { label: string; initial?: number; onSubmit: (n: number) => void; onCancel?: () => void }) {
  const [value, setValue] = useState(initial != null ? String(initial) : "");
  const [bad, setBad] = useState(false);
  function submit() {
    const n = parseRupees(value);
    if (n == null || n <= 0 || n > 1e8) return setBad(true);
    onSubmit(n);
  }
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="ask-price" className="text-[14px] font-bold text-ink">{label}</label>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div className="flex h-12 items-center rounded-[12px] border-2 border-ink bg-cream px-3 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-teal">
          <span className="text-[17px] font-bold text-muted-ink" aria-hidden="true">₹</span>
          <input
            id="ask-price"
            inputMode="decimal"
            autoFocus
            value={value}
            onChange={(e) => { setValue(e.target.value); setBad(false); }}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); if (e.key === "Escape") onCancel?.(); }}
            aria-invalid={bad}
            aria-describedby={bad ? "ask-price-err" : undefined}
            className="w-full bg-transparent px-1.5 text-[17px] font-bold tabular-nums text-ink outline-none"
          />
        </div>
        <button type="button" onClick={submit} className="h-12 rounded-[12px] bg-plum px-4 text-[16px] font-extrabold text-white hover:bg-plum-deep">Check</button>
      </div>
      {bad && <p id="ask-price-err" role="alert" className="text-[14px] font-semibold text-danger">Enter the price as a number, like 3000.</p>}
      {onCancel && <button type="button" onClick={onCancel} className="self-start text-[14px] font-bold text-plum underline underline-offset-2">Keep {initial != null ? inr(initial) : "it"}</button>}
    </div>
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
