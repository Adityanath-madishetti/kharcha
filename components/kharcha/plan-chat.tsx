"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, BookOpen, ExternalLink, Globe, Pause, RotateCcw, Sparkles, Volume2, Wand2 } from "lucide-react";
import type { PlanCard } from "@/lib/plan-cards";
import type { Change } from "@/lib/rehearse";
import { safeAppHref } from "@/lib/plan-pages";
import { withMine } from "@/lib/i18n/examples";
import { PlanCardView } from "./plan-cards";
import { VoiceButton } from "./voice-button";
import { useLang } from "./lang";

// The Plan tab's chat. Each message goes to /api/plan, where Sarvam 105B works
// through tools on the user's own data; the steps stream in as it works, then
// the cards (built from tool results) and its reply. Replies can be read out
// by Sarvam Bulbul. The thread stays on this phone (localStorage).

const MAX_MESSAGE = 1000;
const STORE = "kharcha-chat-v1"; // + ":" + user id, so the thread never shows to another account
const KEEP_TURNS = 40;

export const EXAMPLES = [
  "There's a wedding on the 15th, I need ₹6,000.",
  "Where did my money go this month?",
  "Check my latest bill",
  "Where are tomatoes cheapest for me?",
  "What should I cut to save ₹2,000 more?",
  "Is a restaurant service charge compulsory?",
  "శుక్రవారం తప్ప స్విగ్గీ వద్దు",
];

type Step = { tool: string; label: string; detail: string | null; by: string };
type Open = { href: string; label: string };
export type Turn = {
  role: "user" | "assistant";
  content: string;
  steps?: Step[];
  cards?: PlanCard[];
  opens?: Open[];
  lang?: string;
  fromModel?: boolean;
  meta?: { model: string; tools: number; ms: number };
  changed?: boolean;
};

const BY_STYLE: Record<string, string> = {
  "Sarvam 105B": "bg-plum text-white",
  "Sarvam Prism": "bg-marigold text-ink",
  "Sarvam web search": "bg-[#1F5F8B] text-white",
  "Your bills": "bg-sand text-muted-ink",
  "Your plan": "bg-sand text-muted-ink",
};

export function PlanChat(props: {
  userId: string;
  month: string;
  changes: Change[];
  onChange: (c: Change) => void;
  intro: ReactNode;
  planBar: ReactNode;
}) {
  const lang = useLang();
  const router = useRouter();
  const [text, setText] = useState("");
  const [thread, setThread] = useState<Turn[]>([]);
  const [running, setRunning] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const examples = withMine(EXAMPLES, EXAMPLES[0], lang, 6);

  const storeKey = `${STORE}:${props.userId}`;
  useEffect(() => {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && (k === STORE || (k.startsWith(`${STORE}:`) && k !== storeKey))) localStorage.removeItem(k);
      }
      const raw = JSON.parse(localStorage.getItem(storeKey) ?? "null");
      // Browser storage can only be read after hydration, so this setState belongs in the effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(raw)) setThread(raw.filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.content === "string"));
    } catch {}
    setLoaded(true);
  }, [storeKey]);
  useEffect(() => {
    if (!loaded || running) return;
    try {
      if (thread.length) localStorage.setItem(storeKey, JSON.stringify(thread.slice(-KEEP_TURNS)));
      else localStorage.removeItem(storeKey);
    } catch {}
  }, [thread, loaded, running, storeKey]);
  useEffect(() => {
    if (!thread.length || !end.current) return;
    // Keep the end of the thread above the composer and the tab bar.
    end.current.style.scrollMarginBottom = `${(dock.current?.offsetHeight ?? 0) + 84}px`;
    end.current.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [thread]);

  async function send(message: string, language: string | null = null) {
    const m = message.trim();
    if (!m || running) return;
    if (m.length > MAX_MESSAGE) return setError(`That's ${m.length} characters; the most is ${MAX_MESSAGE}. Split it into two messages.`);
    setError(null);
    setRunning(true);
    setText("");
    if (box.current) box.current.style.height = "";
    const turns = thread.filter((t) => t.content).map((t) => ({ role: t.role, content: t.content }));
    setThread((t) => [...t, { role: "user", content: m }, { role: "assistant", content: "", steps: [], cards: [], opens: [] }]);
    const patch = (fn: (a: Turn) => Turn) => setThread((t) => [...t.slice(0, -1), fn(t[t.length - 1])]);
    let goTo: string | null = null;
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: m, language, month: props.month, changes: props.changes, turns }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error || "Kharcha couldn't answer that just now. Try again.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let replied = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line);
          if (e.type === "step") patch((a) => ({ ...a, steps: [...(a.steps ?? []), { tool: e.tool, label: e.label, detail: e.detail, by: e.by }] }));
          if (e.type === "card") patch((a) => ({ ...a, cards: [...(a.cards ?? []), e.card] }));
          if (e.type === "change") {
            props.onChange(e.change);
            patch((a) => ({ ...a, changed: true }));
          }
          if (e.type === "open") {
            const href = safeAppHref(e.href);
            if (href) {
              patch((a) => ({ ...a, opens: [...(a.opens ?? []), { href, label: String(e.label).slice(0, 80) }] }));
              if (e.now) goTo = href;
            }
          }
          if (e.type === "reply") {
            replied = true;
            patch((a) => ({ ...a, content: e.text, lang: e.lang, fromModel: e.fromModel }));
          }
          if (e.type === "done") patch((a) => ({ ...a, meta: { model: e.model, tools: e.tools, ms: e.ms } }));
          if (e.type === "error") throw new Error(e.message);
        }
      }
      if (!replied) throw new Error("Kharcha didn't finish that. Try again.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setThread((t) => (t[t.length - 1]?.role === "assistant" && !t[t.length - 1].content && !t[t.length - 1].cards?.length ? t.slice(0, -2) : t));
      setText(m);
    } finally {
      setRunning(false);
    }
    if (goTo) setTimeout(() => router.push(goTo!), 900);
  }

  return (
    <>
      <ol className="flex flex-col gap-4 pb-4" aria-live="polite" aria-label="Chat with Kharcha">
        <li>{props.intro}</li>
        {thread.length === 0 && (
          <li className="flex flex-wrap gap-2" aria-label="Things to ask">
            {examples.map((ex) => (
              <button key={ex} type="button" disabled={running} onClick={() => send(ex)} className="rounded-full border-[1.5px] border-plum/40 bg-white px-3 py-1.5 text-left text-[14px] font-semibold text-ink hover:border-plum hover:bg-blush/40 disabled:opacity-60">
                {ex}
              </button>
            ))}
          </li>
        )}
        {thread.map((t, i) => (t.role === "user" ? (
          <li key={i} className="ml-10 self-end rounded-[18px] rounded-br-[4px] bg-plum px-3.5 py-2 text-[16px] font-medium leading-snug whitespace-pre-wrap text-white">{t.content}</li>
        ) : (
          <li key={i}>
            <Answer turn={t} live={running && i === thread.length - 1} onChange={props.onChange} />
          </li>
        )))}
        {thread.length > 0 && !running && (
          <li className="flex justify-center">
            <button type="button" onClick={() => { setThread([]); setError(null); }} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold text-muted-ink hover:bg-sand hover:text-ink">
              <RotateCcw className="size-3.5" aria-hidden="true" /> New chat
            </button>
          </li>
        )}
      </ol>
      <div ref={end} />

      <div ref={dock} className="sticky bottom-[68px] z-10 -mx-5 mt-auto flex flex-col gap-2 border-t-2 border-sand bg-cream/95 px-4 pt-2.5 pb-3 backdrop-blur supports-[backdrop-filter]:bg-cream/85">
        {props.planBar}
        {error && <p role="alert" className="rounded-[12px] bg-notice px-3 py-2 text-[14px] font-medium text-notice-ink">{error}</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
          className="flex items-end gap-2 [&:has([role=group])]:flex-wrap"
        >
          <label htmlFor="plan-input" className="sr-only">Ask Kharcha anything about your money</label>
          <textarea
            id="plan-input"
            ref={box}
            value={text}
            rows={1}
            aria-invalid={text.length > MAX_MESSAGE}
            disabled={running || listening}
            onChange={(e) => {
              setText(e.target.value);
              e.target.style.height = "";
              if (e.target.value) e.target.style.height = `${Math.min(e.target.scrollHeight, 132)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(text);
              }
            }}
            placeholder={running ? "Working…" : "Ask anything…"}
            className="max-h-[132px] min-h-12 min-w-0 flex-1 resize-none rounded-[22px] border-2 border-ink bg-white px-4 py-2.5 text-[16px] leading-snug outline-none focus-visible:ring-3 focus-visible:ring-marigold/60 disabled:opacity-60"
          />
          <div className="flex-none [&:has([role=group])]:basis-full">
            <VoiceButton
              label="Speak your question"
              iconOnly
              disabled={running}
              onBusy={setListening}
              onError={setError}
              onText={(t, language) => send(t, language)}
              className="inline-flex size-12 items-center justify-center rounded-full border-2 border-plum bg-white text-plum hover:bg-blush/40 disabled:opacity-60"
            />
          </div>
          <button type="submit" aria-label="Send" disabled={running || !text.trim() || text.length > MAX_MESSAGE} className="inline-flex size-12 flex-none items-center justify-center rounded-full bg-plum text-white hover:bg-plum-deep disabled:opacity-40">
            {running ? <span className="size-2.5 animate-pulse rounded-full bg-white" aria-hidden="true" /> : <ArrowUp className="size-5" strokeWidth={2.6} aria-hidden="true" />}
          </button>
        </form>
        {text.length > MAX_MESSAGE * 0.8 && (
          <p className={`text-[12px] font-semibold ${text.length > MAX_MESSAGE ? "text-danger" : "text-muted-ink"}`}>{text.length} of {MAX_MESSAGE} characters</p>
        )}
      </div>
    </>
  );
}

function Answer({ turn, live, onChange }: { turn: Turn; live: boolean; onChange: (c: Change) => void }) {
  const steps = turn.steps ?? [];
  const [open, setOpen] = useState(false);
  const showSteps = live || open;
  return (
    <div className="flex flex-col gap-2">
      {steps.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {!live && (
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-1.5 self-start text-[13px] font-bold text-muted-ink hover:text-plum">
              <Wand2 className="size-3.5" aria-hidden="true" />
              {steps.length} step{steps.length === 1 ? "" : "s"}: {[...new Set(steps.map((s) => s.by))].join(", ")}
              <span aria-hidden="true">{open ? "▴" : "▾"}</span>
            </button>
          )}
          {showSteps && (
            <ul className="flex flex-col gap-1.5 border-l-2 border-sand pl-3">
              {steps.map((s, j) => (
                <li key={j} className="flex flex-col gap-0.5 text-[14px] leading-snug">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full px-2 py-px text-[11px] font-extrabold ${BY_STYLE[s.by] ?? "bg-sand text-muted-ink"}`}>{s.by}</span>
                    <span className="font-bold text-ink">{s.label}</span>
                  </span>
                  {s.detail && <span className="text-[13px] text-muted-ink">{s.detail}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {live && !turn.content && (
        <p className="flex items-center gap-2 text-[14px] font-semibold text-muted-ink">
          <span className="rounded-full bg-plum px-2 py-px text-[11px] font-extrabold text-white">Sarvam 105B</span>
          <span className="size-2 animate-pulse rounded-full bg-plum" aria-hidden="true" /> {steps.length ? "Working…" : "Thinking…"}
        </p>
      )}
      {(turn.cards ?? []).map((c, j) => <PlanCardView key={j} card={c} onChange={onChange} />)}
      {turn.content && (
        <div className="mr-6 flex flex-col gap-1.5 rounded-[18px] rounded-bl-[4px] border-[1.5px] border-line bg-white px-3.5 py-2.5 text-[16px] leading-snug text-ink">
          <Rich text={turn.content} />
        </div>
      )}
      {(turn.opens ?? []).map((o) => (
        <a key={o.href} href={o.href} className="inline-flex items-center gap-2 self-start rounded-full border-2 border-plum bg-white px-3.5 py-1.5 text-[14px] font-extrabold text-plum no-underline hover:bg-blush/40">
          <ExternalLink className="size-4" aria-hidden="true" /> Open {o.label}
        </a>
      ))}
      {turn.content && !live && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-semibold text-faint-ink">
          {turn.fromModel === false ? (
            <span className="flex items-center gap-1"><BookOpen className="size-3.5" aria-hidden="true" /> Written by Kharcha from your data</span>
          ) : (
            <span className="flex items-center gap-1"><Sparkles className="size-3.5" aria-hidden="true" /> Sarvam 105B{turn.meta ? ` · ${turn.meta.tools} tool${turn.meta.tools === 1 ? "" : "s"} · ${(turn.meta.ms / 1000).toFixed(1)} s` : ""}</span>
          )}
          {turn.cards?.some((c) => c.kind === "web") && <span className="flex items-center gap-1"><Globe className="size-3.5" aria-hidden="true" /> Sarvam web search</span>}
          <Listen text={turn.content} lang={turn.lang ?? "en-IN"} />
        </div>
      )}
    </div>
  );
}

// **bold**, and lines starting with "- " as a list. Nothing else is rendered as markup.
function Rich({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      blocks.push({ list: false, lines: [] });
      continue;
    }
    const item = /^[-•*]\s+/.test(line);
    const last = blocks[blocks.length - 1];
    if (last && last.list === item && last.lines.length) last.lines.push(item ? line.replace(/^[-•*]\s+/, "") : line);
    else blocks.push({ list: item, lines: [item ? line.replace(/^[-•*]\s+/, "") : line] });
  }
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : p.replace(/\*/g, "")));
  return (
    <>
      {blocks.filter((b) => b.lines.length).map((b, i) =>
        b.list ? (
          <ul key={i} className="flex list-disc flex-col gap-1 pl-5">
            {b.lines.map((l, j) => <li key={j}>{inline(l)}</li>)}
          </ul>
        ) : (
          <p key={i}>{inline(b.lines.join(" "))}</p>
        ),
      )}
    </>
  );
}

// Read a reply out with Sarvam Bulbul (/api/speak).
let speaking: { el: HTMLAudioElement; stop: () => void } | null = null; // one reply read out at a time

function Listen({ text, lang }: { text: string; lang: string }) {
  const [state, setState] = useState<"idle" | "loading" | "playing" | "failed">("idle");
  const player = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => player.current?.pause(), []);
  function claim(el: HTMLAudioElement) {
    if (speaking && speaking.el !== el) speaking.stop();
    speaking = { el, stop: () => { el.pause(); setState("idle"); } };
  }
  async function toggle() {
    if (state === "playing") {
      player.current?.pause();
      return setState("idle");
    }
    if (player.current) {
      claim(player.current);
      player.current.currentTime = 0;
      return player.current.play().then(() => setState("playing")).catch(() => setState("failed"));
    }
    setState("loading");
    try {
      const plain = text.replace(/\*\*/g, "").replace(/^[-•*]\s+/gm, "").replace(/\s+/g, " ").trim().slice(0, 600);
      const res = await fetch("/api/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: plain, lang }) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.audio) return setState("failed");
      const el = new Audio(`data:audio/wav;base64,${body.audio}`);
      el.onended = () => setState("idle");
      player.current = el;
      claim(el);
      await el.play();
      setState("playing");
    } catch {
      setState("failed");
    }
  }
  if (state === "failed") return <span>Couldn&apos;t read it out</span>;
  return (
    <button type="button" onClick={toggle} disabled={state === "loading"} className="inline-flex min-h-8 items-center gap-1 rounded-full px-1.5 text-plum hover:bg-blush/50 disabled:opacity-60">
      {state === "playing" ? <Pause className="size-3.5" aria-hidden="true" /> : <Volume2 className="size-3.5" aria-hidden="true" />}
      {state === "loading" ? "Bulbul is reading…" : state === "playing" ? "Stop" : "Listen · Bulbul"}
    </button>
  );
}
