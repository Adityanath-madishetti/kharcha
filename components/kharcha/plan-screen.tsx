"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Lock, PenLine, Search, Sparkles, Trash2, X } from "lucide-react";
import { categoryColor, categoryLabel } from "@/lib/categories";
import { monthName } from "@/lib/dates";
import type { KnowledgeRow } from "@/lib/knowledge";
import {
  planNoteLabel,
  describeChange,
  difference,
  mergeChanges,
  outlook,
  planToSave,
  rehearse,
  weekday,
  WEEKDAY_NAMES,
  type Change,
  type Day,
  type RBill,
  type Rehearsal,
} from "@/lib/rehearse";
import { lockInPlan } from "@/app/plan/actions";
import { VoiceButton } from "./voice-button";
import { T, useLang } from "./lang";
import { btn, inr } from "./ui";
import { withMine } from "@/lib/i18n/examples";

// The Plan tab's screen. Everything shown is worked out by lib/rehearse.ts
// from the props (the user's own bills and Knows-you cards); the planner only
// proposes changes, which land in "Your plan" for the user to keep or remove.

const r0 = (n: number) => inr(Math.round(n));
const card = "flex flex-col gap-3 rounded-[20px] border-2 border-ink bg-white p-4 shadow-khata";
const pill = "self-start rounded-full px-3 py-0.5 text-sm font-extrabold";
const dayLabel = (iso: string) => `${Number(iso.slice(8, 10))} ${monthName(iso).slice(0, 3)}`;
const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(Math.round(n)));
const MAX_MESSAGE = 400;

const EXAMPLES = [
  "There's a wedding on the 15th, I need ₹6,000.",
  "శుక్రవారం తప్ప స్విగ్గీ వద్దు",
  "What should I cut to save ₹2,000 more?",
  "शनिवार और रविवार को ऑटो नहीं",
];

type Step = { tool: string; label: string; detail: string | null };
type Turn = { role: "user" | "assistant"; content: string; steps?: Step[]; fromModel?: boolean };

export function PlanScreen(props: {
  today: string;
  month: string;
  months: string[];
  budget: number | null;
  budgetFrom: string | null;
  bills: RBill[];
  knowledge: KnowledgeRow[];
}) {
  const { today, month, budget, bills, knowledge } = props;
  const router = useRouter();
  const storeKey = `kharcha-plan-${month}`;
  // `changes`: not saved yet. `kept`: habit changes already locked in (they
  // live in a "Plan for <month>" note on Knows you, and here on this phone).
  const [changes, setChanges] = useState<Change[]>([]);
  const [kept, setKept] = useState<Change[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(storeKey) ?? "null");
      // Browser storage can only be read after hydration, so these setStates belong in the effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(raw?.changes)) setChanges(mergeChanges(raw.changes));
      if (Array.isArray(raw?.kept)) setKept(mergeChanges(raw.kept));
    } catch {}
    setLoaded(true);
  }, [storeKey]);
  useEffect(() => {
    if (!loaded) return;
    try {
      if (changes.length || kept.length) localStorage.setItem(storeKey, JSON.stringify({ changes, kept }));
      else localStorage.removeItem(storeKey);
    } catch {}
  }, [changes, kept, loaded, storeKey]);

  const all = useMemo(() => mergeChanges([...kept, ...changes]), [kept, changes]);
  // "As usual": the month with the caps already on Knows you, before any plan change.
  const asUsual = useMemo(() => rehearse({ today, month, budget, bills, knowledge, useCaps: true }), [today, month, budget, bills, knowledge]);
  const plan = useMemo(() => rehearse({ today, month, budget, bills, knowledge, changes: all, useCaps: true }), [today, month, budget, bills, knowledge, all]);
  const changed = all.length > 0;
  const savedNote = useMemo(() => {
    const row = knowledge.find((r) => r.kind === "context" && r.label === planNoteLabel(month));
    return row ? { label: row.label!, text: row.raw_text.replace(/^From your plan for [^:]+:\s*/, "") } : null;
  }, [knowledge, month]);
  // The plan applies the caps already on Knows you, even before any new change.
  const shown = plan;
  const [picked, setPicked] = useState<string | null>(null);

  const addChange = (c: Change) => setChanges((list) => mergeChanges([...list, c]));

  return (
    <div className="flex flex-col gap-5">
      {props.months.length > 1 && <MonthTabs months={props.months} month={month} />}
      <Outlook asUsual={asUsual} plan={shown} changed={changed} budgetFrom={props.budgetFrom} />
      <Planner month={month} changes={all} onChange={addChange} />
      {!kept.length && savedNote && (
        <p className="rounded-[14px] border-[1.5px] border-line bg-white px-3.5 py-3 text-[15px] leading-snug text-muted-ink">
          <b className="text-ink">{savedNote.label}</b> is saved on Knows you: {savedNote.text}. It was locked in on another phone or browser, so this calendar doesn&apos;t include those habit changes. Make them again here to see them in the calendar.
        </p>
      )}
      {changed && (
        <YourPlan
          month={month}
          asUsual={asUsual}
          plan={plan}
          changes={changes}
          kept={kept}
          knowledge={knowledge}
          onRemove={(i) => setChanges((list) => list.filter((_, j) => j !== i))}
          onRemoveKept={(i) => setKept((list) => list.filter((_, j) => j !== i))}
          onSaved={() => {
            setKept((k) => mergeChanges([...k, ...changes.filter((c) => c.type === "habit")]));
            setChanges([]);
            router.refresh();
          }}
        />
      )}
      <Calendar plan={shown} picked={picked} onPick={setPicked} />
      {shown.habits.length > 0 && <Habits plan={shown} onChange={addChange} />}
      <Footer plan={shown} />
    </div>
  );
}

function MonthTabs({ months, month }: { months: string[]; month: string }) {
  return (
    <nav aria-label="Month to plan" className="flex gap-2">
      {months.map((m, i) => {
        const on = m === month;
        const label = i === 0 && months.length > 1 ? `Rest of ${monthName(m)}` : monthName(m);
        return on ? (
          <span key={m} aria-current="page" className="rounded-full bg-plum px-4 py-2 text-[15px] font-extrabold text-white">{label}</span>
        ) : (
          <Link key={m} href={`/plan?m=${m}`} className="rounded-full border-2 border-plum bg-white px-4 py-1.5 text-[15px] font-extrabold text-plum no-underline">{label}</Link>
        );
      })}
    </nav>
  );
}

// ── the headline and chart ──────────────────────────────────────────────────

function Outlook({ asUsual, plan, changed, budgetFrom }: { asUsual: Rehearsal; plan: Rehearsal; changed: boolean; budgetFrom: string | null }) {
  const p = plan;
  const head =
    p.available == null ? { pill: "No budget", cls: "bg-sand text-muted-ink", title: `No budget for ${p.monthLabel} yet` }
    : !p.enough ? { pill: "Learning", cls: "bg-sand text-muted-ink", title: "Not enough bills to rehearse yet" }
    : p.runOut ? { pill: "Runs out", cls: "bg-notice text-notice-ink", title: `Money runs out on ${dayLabel(p.runOut)}` }
    : { pill: "Lasts the month", cls: "bg-mint text-mint-ink", title: `${r0(p.endBalance ?? 0)} left at the end of ${p.monthLabel}` };
  return (
    <section aria-label="How the month goes" className={card}>
      <span className={`${pill} ${head.cls}`}><T inline>{head.pill}</T></span>
      <h2 className="text-[26px] leading-[1.15] font-extrabold">{head.title}</h2>
      {p.enough ? (
        <p className="text-[15px] leading-snug font-medium text-muted-ink">{changed ? "With your plan. " : "If the month goes like your last few. "}{outlook(p)}</p>
      ) : (
        <p className="text-[15px] leading-snug font-medium text-muted-ink">
          Kharcha needs about two weeks of bills to see your habits. Payments on Knows you are already in the calendar below.
        </p>
      )}
      {p.available != null && p.days.length > 1 && p.enough && <PlanChart asUsual={asUsual} plan={p} changed={changed} />}
      {p.available != null && (
        <dl className="grid grid-cols-3 gap-2 border-t-[1.5px] border-dashed border-line pt-3 text-center">
          <Fig label="Budget" value={r0(p.budget ?? 0)} note={budgetFrom ? `as in ${monthName(budgetFrom)}` : null} />
          <Fig label={p.current ? "Spent so far" : "Goal saving"} value={r0(p.current ? p.spentSoFar : p.setAside)} note={p.current && p.setAside ? `+ ${r0(p.setAside)} saving` : null} />
          <Fig label="Expected" value={r0(p.planned)} note={p.current ? `from ${dayLabel(p.start)}` : null} />
        </dl>
      )}
    </section>
  );
}

function Fig({ label, value, note }: { label: string; value: string; note: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[13px] font-semibold text-muted-ink">{label}</dt>
      <dd className="text-[17px] font-extrabold tabular-nums">{value}</dd>
      {note && <dd className="text-[12px] text-faint-ink">{note}</dd>}
    </div>
  );
}

// Money left for spending, day by day: as usual (faint) and with the plan (plum).
function PlanChart({ asUsual, plan, changed }: { asUsual: Rehearsal; plan: Rehearsal; changed: boolean }) {
  const W = 314, H = 170, L = 6, R = 14, TOP = 24, B = 28;
  const avail = plan.available!;
  const left = (r: Rehearsal) => r.days.map((d) => avail - d.cumulative);
  const a = left(asUsual), b = left(plan);
  const n = plan.days.length;
  const top = Math.max(avail, 1) * 1.08;
  const bottom = Math.min(0, ...a, ...b) * 1.1;
  const x = (i: number) => L + (i / Math.max(n - 1, 1)) * (W - L - R);
  const y = (v: number) => TOP + ((top - v) / (top - bottom)) * (H - TOP - B);
  const pts = (vals: number[]) => vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const zero = y(0);
  const run = plan.runOut ? plan.days.findIndex((d) => d.date === plan.runOut) : -1;
  const label = `Money left for spending through ${plan.monthLabel}: starts at ${r0(avail)} and ends at ${r0(plan.endBalance ?? 0)}${plan.runOut ? `, running out on ${dayLabel(plan.runOut)}` : ""}.`;
  return (
    <figure className="m-0 flex flex-col gap-1.5">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full overflow-visible">
        <line x1={L} y1={zero} x2={W - R} y2={zero} stroke="#2A1A1F" strokeWidth="2" strokeDasharray="6 5" />
        <text x={L} y={zero + 15} fontSize="12" fontWeight="800" className="fill-ink">₹0</text>
        <text x={L} y={TOP - 8} fontSize="13" fontWeight="800" className="fill-ink tabular-nums">{r0(avail)} to spend</text>
        {changed && <polyline points={pts(a)} fill="none" stroke="#C9B3A8" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
        <polyline points={pts(b)} fill="none" stroke="#9E1B4F" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
        {run >= 0 && (
          <>
            <circle cx={x(run)} cy={y(b[run])} r="7" fill="#FFE9C2" stroke="#B3261E" strokeWidth="2.5" />
            <text x={Math.min(Math.max(x(run), L + 30), W - R - 30)} y={y(b[run]) + 22} fontSize="13" fontWeight="800" textAnchor="middle" className="fill-danger">{dayLabel(plan.runOut!)}</text>
          </>
        )}
        <circle cx={x(n - 1)} cy={y(b[n - 1])} r="5" fill="#FFFFFF" stroke="#9E1B4F" strokeWidth="3" />
        <text x={L} y={H - 6} fontSize="12" className="fill-muted-ink">{dayLabel(plan.start)}</text>
        <text x={W - R} y={H - 6} fontSize="12" textAnchor="end" className="fill-muted-ink">{dayLabel(plan.end)}</text>
      </svg>
      {changed && (
        <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-ink">
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="w-5 border-t-[3px] border-plum" /> <T inline>Your plan</T></span>
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="w-5 border-t-[3px] border-[#C9B3A8]" /> <T inline>As usual</T></span>
        </figcaption>
      )}
    </figure>
  );
}

// ── the planner ─────────────────────────────────────────────────────────────

function stepIcon(tool: string) {
  if (tool.startsWith("suggest_cuts")) return <Sparkles className="size-4" aria-hidden="true" />;
  if (tool.startsWith("look_at")) return <Search className="size-4" aria-hidden="true" />;
  return <PenLine className="size-4" aria-hidden="true" />;
}

function Planner({ month, changes, onChange }: { month: string; changes: Change[]; onChange: (c: Change) => void }) {
  const lang = useLang();
  const [text, setText] = useState("");
  const [thread, setThread] = useState<Turn[]>([]);
  const [running, setRunning] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = useRef<HTMLDivElement>(null);
  const examples = withMine(EXAMPLES, EXAMPLES[0], lang, 3);

  async function send(message: string, language: string | null = null) {
    const m = message.replace(/\s+/g, " ").trim();
    if (!m || running) return;
    if (m.length > MAX_MESSAGE) return setError(`Too long to plan in one go: ${m.length} of ${MAX_MESSAGE} characters. Split it into two messages.`);
    setError(null);
    setRunning(true);
    setText("");
    const turns = thread.map((t) => ({ role: t.role, content: t.content }));
    setThread((t) => [...t, { role: "user", content: m }, { role: "assistant", content: "", steps: [] }]);
    const patch = (fn: (a: Turn) => Turn) => setThread((t) => [...t.slice(0, -1), fn(t[t.length - 1])]);
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: m, language, month, changes, turns }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error || "Kharcha couldn't plan that just now. Try again.");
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
          if (e.type === "step") patch((a) => ({ ...a, steps: [...(a.steps ?? []), { tool: e.tool, label: e.label, detail: e.detail }] }));
          if (e.type === "change") onChange(e.change);
          if (e.type === "reply") {
            replied = true;
            patch((a) => ({ ...a, content: e.text, fromModel: e.fromModel }));
          }
          if (e.type === "error") throw new Error(e.message);
        }
      }
      if (!replied) throw new Error("Kharcha didn't finish that. Try again.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setThread((t) => (t[t.length - 1]?.role === "assistant" && !t[t.length - 1].content ? t.slice(0, -2) : t));
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    live.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [thread]);

  return (
    <section aria-label="Plan with Kharcha" className={card}>
      <h2 className="text-xl font-extrabold"><T>Plan with Kharcha</T></h2>
      <p className="text-[15px] leading-snug text-muted-ink">
        Tell it about the month in any language: an expense coming up, a habit to cut, a limit to keep. It looks up your own bills, changes the plan, and shows you what moved.
      </p>

      {thread.length > 0 && (
        <ol className="flex flex-col gap-3" aria-live="polite">
          {thread.map((t, i) =>
            t.role === "user" ? (
              <li key={i} className="self-end rounded-[16px] rounded-br-[4px] bg-blush px-3.5 py-2 text-[16px] font-semibold text-ink">{t.content}</li>
            ) : (
              <li key={i} className="flex flex-col gap-2">
                {(t.steps ?? []).length > 0 && (
                  <ul className="flex flex-col gap-1.5 border-l-2 border-sand pl-3">
                    {(t.steps ?? []).map((s, j) => (
                      <li key={j} className="flex items-start gap-2 text-[14px] leading-snug">
                        <span className="mt-0.5 flex size-6 flex-none items-center justify-center rounded-full bg-cream text-plum">{stepIcon(s.tool)}</span>
                        <span>
                          <span className="font-bold text-ink">{s.label}</span>
                          {s.detail && <span className="block text-muted-ink">{s.detail}</span>}
                        </span>
                      </li>
                    ))}
                    {running && i === thread.length - 1 && !t.content && (
                      <li className="flex items-center gap-2 text-[14px] font-semibold text-muted-ink">
                        <span className="size-2 animate-pulse rounded-full bg-plum" aria-hidden="true" /> Working…
                      </li>
                    )}
                  </ul>
                )}
                {running && i === thread.length - 1 && !t.content && !(t.steps ?? []).length && (
                  <p className="flex items-center gap-2 text-[14px] font-semibold text-muted-ink">
                    <span className="size-2 animate-pulse rounded-full bg-plum" aria-hidden="true" /> Reading your month…
                  </p>
                )}
                {t.content && <p className="rounded-[16px] rounded-bl-[4px] bg-cream px-3.5 py-2.5 text-[16px] leading-snug text-ink">{t.content}</p>}
              </li>
            ),
          )}
        </ol>
      )}
      <div ref={live} />

      {error && <p role="alert" className="rounded-[12px] bg-notice px-3 py-2 text-[15px] font-medium text-notice-ink">{error}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="flex flex-col gap-2"
      >
        <label htmlFor="plan-input" className="sr-only">What should Kharcha plan?</label>
        <textarea
          id="plan-input"
          value={text}
          rows={2}
          aria-invalid={text.length > MAX_MESSAGE}
          aria-describedby="plan-count"
          disabled={running || listening}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
          placeholder="There's a wedding on the 15th, I need ₹6,000…"
          className="min-h-[72px] w-full resize-none rounded-[14px] border-2 border-ink bg-white px-3.5 py-2.5 text-[17px] leading-snug outline-none focus-visible:ring-3 focus-visible:ring-marigold/60 disabled:opacity-60"
        />
        {text.length > MAX_MESSAGE * 0.8 && (
          <p id="plan-count" className={`text-[13px] font-semibold ${text.length > MAX_MESSAGE ? "text-danger" : "text-muted-ink"}`}>
            {text.length > MAX_MESSAGE ? `Too long to plan in one go: ${text.length} of ${MAX_MESSAGE} characters. Split it into two messages.` : `${text.length} of ${MAX_MESSAGE} characters`}
          </p>
        )}
        <div className="flex gap-2">
          <button type="submit" disabled={running || !text.trim() || text.length > MAX_MESSAGE} className={`${btn.primary} flex-1`}>
            {running ? "Planning…" : "Plan it"}
          </button>
          <VoiceButton label="Say it" disabled={running} onBusy={setListening} onError={setError} onText={(t, language) => send(t, language)} />
        </div>
      </form>

      {thread.length === 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] font-semibold text-muted-ink">Try:</p>
          <div className="flex flex-wrap gap-2">
            {examples.map((ex) => (
              <button key={ex} type="button" disabled={running} onClick={() => send(ex)} className="rounded-full border-[1.5px] border-line bg-cream px-3 py-1.5 text-left text-[14px] font-semibold text-ink hover:border-plum disabled:opacity-60">
                {ex}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// ── the changes so far, and locking them in ─────────────────────────────────

function YourPlan(props: {
  month: string;
  asUsual: Rehearsal;
  plan: Rehearsal;
  changes: Change[];
  kept: Change[];
  knowledge: KnowledgeRow[];
  onRemove: (i: number) => void;
  onRemoveKept: (i: number) => void;
  onSaved: () => void;
}) {
  const { asUsual, plan, changes, kept, month } = props;
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const items = planToSave(plan, changes, asUsual.habits, props.knowledge, kept);
  const diff = difference(asUsual, plan);

  async function save() {
    setSaving(true);
    setError(null);
    const r = await lockInPlan(month, changes, kept).catch(() => ({ ok: false as const, error: "Couldn't save the plan. Try again." }));
    setSaving(false);
    if (!r.ok) return setError(r.error);
    setConfirming(false);
    props.onSaved();
  }

  const row = (c: Change, saved: boolean, remove: () => void, key: string) => (
    <li key={key} className="flex items-center gap-2 py-2">
      <span className="flex-1 text-[16px] font-semibold">
        {describeChange(c, asUsual.habits, month)}
        {saved && <span className="ml-2 rounded-full bg-mint px-2 py-0.5 align-middle text-[12px] font-bold text-mint-ink">Saved</span>}
      </span>
      <button type="button" onClick={remove} aria-label={`Remove: ${describeChange(c, asUsual.habits, month)}`} className="flex size-10 flex-none items-center justify-center rounded-full text-muted-ink hover:bg-blush hover:text-plum">
        <X className="size-5" aria-hidden="true" />
      </button>
    </li>
  );

  return (
    <section aria-label="Your plan" className={`${card} border-plum`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold"><T>Your plan</T></h2>
        {changes.length > 0 && <span className="flex-none rounded-full bg-sand px-2.5 py-0.5 text-[13px] font-bold text-muted-ink">Not saved yet</span>}
      </div>
      <ul className="flex flex-col divide-y-[1.5px] divide-dashed divide-line">
        {kept.map((c, i) => row(c, true, () => props.onRemoveKept(i), `k${i}`))}
        {changes.map((c, i) => row(c, false, () => props.onRemove(i), `c${i}`))}
      </ul>
      {diff.length === 0 && (
        <p className="rounded-[14px] bg-sand/60 px-3.5 py-2.5 text-[15px] font-semibold text-muted-ink">
          No change to the month&apos;s total: a cap you already have keeps this spending down, or the change falls outside the days left.
        </p>
      )}
      {diff.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-[14px] bg-mint/50 px-3.5 py-2.5 text-[15px] font-semibold text-mint-ink">
          {diff.map((d) => <li key={d}>{d}</li>)}
        </ul>
      )}
      {changes.length > 0 && !confirming && (
        <button type="button" onClick={() => setConfirming(true)} className={`${btn.primary} h-auto min-h-14 py-2 text-left`}>
          <Lock className="size-5 flex-none" aria-hidden="true" />
          <span className="min-w-0"><T>Lock in the plan</T></span>
        </button>
      )}
      {confirming && (
        <div className="flex flex-col gap-3 rounded-[14px] border-2 border-ink bg-cream p-3.5">
          <p className="text-[16px] font-bold">This saves to Knows you:</p>
          <ul className="flex flex-col gap-2 text-[15px] leading-snug">
            {items.map((it, i) => (
              <li key={i} className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 flex-none text-mint-ink" aria-hidden="true" />
                {it.kind === "commitment" ? (
                  <span><b>Payment:</b> {it.label}, {r0(it.amount)} on {dayLabel(it.date)}. It counts only in {monthName(it.date)}.</span>
                ) : it.kind === "target" ? (
                  <span><b>Spending cap:</b> {it.label}, at most {r0(it.amount)} a month{it.replaces != null ? `, instead of ${r0(it.replaces)}` : ""}. It applies from now on{plan.current ? "" : `: ${plan.monthLabel}, and this month too`}.</span>
                ) : (
                  <span><b>Keep in mind:</b> {it.label}: {it.text}. Ask takes it into account; the Plan tab keeps it on this phone.</span>
                )}
              </li>
            ))}
          </ul>
          {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={saving} onClick={save} className={`${btn.primary} flex-1`}>{saving ? "Saving…" : "Save the plan"}</button>
            <button type="button" disabled={saving} onClick={() => setConfirming(false)} className={btn.outline}>Back</button>
          </div>
        </div>
      )}
    </section>
  );
}

// ── the calendar ────────────────────────────────────────────────────────────

function Calendar({ plan, picked, onPick }: { plan: Rehearsal; picked: string | null; onPick: (d: string | null) => void }) {
  if (!plan.days.length) return null;
  const lead = weekday(plan.days[0].date); // empty cells before the first day
  const pickedDay = plan.days.find((d) => d.date === picked) ?? null;
  const ranOut = (d: Day) => plan.available != null && d.cumulative > plan.available;
  return (
    <section aria-label="Your month, day by day" className={card}>
      <h2 className="text-xl font-extrabold"><T>Your month, day by day</T></h2>
      <div className="grid grid-cols-7 gap-1 text-center" aria-label={`${plan.monthLabel}, expected spending each day`}>
        {WEEKDAY_NAMES.map((w) => (
          <span key={w} aria-hidden="true" className="pb-1 text-[12px] font-bold text-muted-ink">{w.slice(0, 2)}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} aria-hidden="true" />)}
        {plan.days.map((d) => {
          const big = d.items.some((it) => it.kind !== "habit");
          const out = ranOut(d);
          const on = d.date === picked;
          const cats = [...new Set(d.items.map((it) => it.category))].slice(0, 3);
          return (
            <button
              key={d.date}
              type="button"
              aria-pressed={on}
              aria-label={`${dayLabel(d.date)}: ${r0(d.total)} expected${out ? ", past what you can spend" : ""}`}
              onClick={() => onPick(on ? null : d.date)}
              className={`flex min-h-[54px] flex-col items-center justify-start gap-0.5 rounded-[10px] border-[1.5px] px-0.5 pt-1 pb-1 ${
                on ? "border-plum bg-blush" : out ? "border-danger/60 bg-[#FFF1EE]" : big ? "border-ink bg-notice" : "border-line bg-white"
              }`}
            >
              <span className="text-[12px] font-bold text-muted-ink">{Number(d.date.slice(8))}</span>
              <span className={`text-[13px] leading-none font-extrabold tabular-nums ${out ? "text-danger" : "text-ink"}`}>{compact(d.total)}</span>
              <span className="flex gap-0.5" aria-hidden="true">
                {cats.map((c) => <span key={c} className="size-1.5 rounded-full" style={{ background: categoryColor(c) }} />)}
              </span>
            </button>
          );
        })}
      </div>
      {pickedDay ? (
        <div className="flex flex-col gap-1.5 rounded-[14px] bg-cream px-3.5 py-3">
          <p className="text-[16px] font-extrabold">{WEEKDAY_NAMES[weekday(pickedDay.date)]}, {dayLabel(pickedDay.date)} · {r0(pickedDay.total)}</p>
          <ul className="flex flex-col gap-1 text-[15px]">
            {pickedDay.items.map((it, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span className="flex items-center gap-2"><span className="size-2.5 flex-none rounded-full" style={{ background: categoryColor(it.category) }} aria-hidden="true" />{it.label}{it.kind === "fixed" && <span className="text-[13px] text-muted-ink">payment</span>}{it.kind === "once" && <span className="text-[13px] text-muted-ink">from your plan</span>}</span>
                <span className="font-bold tabular-nums">{r0(it.amount)}</span>
              </li>
            ))}
            {pickedDay.everyday >= 1 && (
              <li className="flex justify-between gap-2 text-muted-ink"><span>Everyday small spending</span><span className="tabular-nums">{r0(pickedDay.everyday)}</span></li>
            )}
          </ul>
          <p className="text-[13px] text-muted-ink tabular-nums">
            {plan.available != null && (pickedDay.cumulative > plan.available ? `By the end of this day: ${r0(pickedDay.cumulative - plan.available)} past what you can spend.` : `Left after this day: ${r0(plan.available - pickedDay.cumulative)}.`)}
          </p>
        </div>
      ) : (
        <p className="text-[13px] text-muted-ink">Tap a day to see what Kharcha expects. Yellow days have a payment; red days are past what you can spend.</p>
      )}
    </section>
  );
}

// ── habits, with quick changes ──────────────────────────────────────────────

function Habits({ plan, onChange }: { plan: Rehearsal; onChange: (c: Change) => void }) {
  return (
    <section aria-label="Habits" className={card}>
      <h2 className="text-xl font-extrabold"><T>Habits</T></h2>
      <p className="text-[14px] leading-snug text-muted-ink">Found in your bills from the last {Math.round(plan.historyDays / 7)} weeks. Change one here, or ask the planner.</p>
      <ul className="flex flex-col divide-y-[1.5px] divide-dashed divide-line">
        {plan.habits.map((h) => (
          <li key={h.id} className="flex flex-col gap-1.5 py-2.5">
            <div className="flex items-start justify-between gap-2">
              <span className="flex items-center gap-2 text-[16px] font-bold">
                <span className="size-2.5 flex-none rounded-full" style={{ background: categoryColor(h.category) }} aria-hidden="true" />
                {h.label}
              </span>
              <span className="text-[16px] font-extrabold tabular-nums">{r0(h.plannedAmount)}</span>
            </div>
            <p className="text-[14px] leading-snug text-muted-ink">
              {h.stopped ? "Stopped in your plan" : `${h.plannedVisits} time${h.plannedVisits === 1 ? "" : "s"} this month · about ${r0(h.amount)} each`}
              {!h.stopped && h.weekdays.length > 0 && h.weekdays.length < 7 && ` · usually ${h.weekdays.map((w) => WEEKDAY_NAMES[w].slice(0, 3)).join(", ")}`}
              {` · ${categoryLabel(h.category)}`}
            </p>
            {!h.stopped && (
              <div className="flex gap-2">
                {h.plannedVisits >= 2 && (
                  <button type="button" onClick={() => onChange({ type: "habit", habit: h.id, perWeek: Math.round((h.perWeek / 2) * 100) / 100 })} className="rounded-full border-[1.5px] border-plum px-3 py-1 text-[14px] font-bold text-plum hover:bg-blush">
                    Half as often
                  </button>
                )}
                <button type="button" onClick={() => onChange({ type: "habit", habit: h.id, perWeek: 0 })} className="flex items-center gap-1 rounded-full border-[1.5px] border-line px-3 py-1 text-[14px] font-bold text-muted-ink hover:border-plum hover:text-plum">
                  <Trash2 className="size-3.5" aria-hidden="true" /> Stop
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Footer({ plan }: { plan: Rehearsal }) {
  if (!plan.enough) return null;
  return (
    <p className="text-center text-[13px] leading-normal text-faint-ink">
      Rehearsed from {plan.historyDays} days of your bills. Everyday small spending: {r0(plan.everydayPerDay)} a day.
      {plan.oneOffs.length > 0 && ` Left out as one-offs: ${plan.oneOffs.map((o) => `${o.label} ${r0(o.amount)} (${dayLabel(o.date)})`).join(", ")}.`}
      {" "}A rehearsal, not a promise: it shows what your usual pattern adds up to.
    </p>
  );
}
