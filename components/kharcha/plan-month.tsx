"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Lock, Trash2, X } from "lucide-react";
import { categoryColor, categoryLabel } from "@/lib/categories";
import { monthName } from "@/lib/dates";
import type { KnowledgeRow } from "@/lib/knowledge";
import { describeChange, difference, outlook, planToSave, weekday, WEEKDAY_NAMES, type Change, type Day, type Rehearsal } from "@/lib/rehearse";
import { lockInPlan } from "@/app/plan/actions";
import { T } from "./lang";
import { btn, inr } from "./ui";

// The month on the Plan tab: the headline and chart, the calendar, habits and
// "Your plan". Everything here is worked out by lib/rehearse.ts in the browser.

export const r0 = (n: number) => inr(Math.round(n));
export const card = "flex flex-col gap-3 rounded-[20px] border-2 border-ink bg-white p-4 shadow-khata";
const pill = "self-start rounded-full px-3 py-0.5 text-sm font-extrabold";
export const dayLabel = (iso: string) => `${Number(iso.slice(8, 10))} ${monthName(iso).slice(0, 3)}`;
const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(Math.round(n)));

export function MonthTabs({ months, month }: { months: string[]; month: string }) {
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

export function Outlook({ asUsual, plan, changed, budgetFrom }: { asUsual: Rehearsal; plan: Rehearsal; changed: boolean; budgetFrom: string | null }) {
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

export function Fig({ label, value, note }: { label: string; value: string; note: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[13px] font-semibold text-muted-ink">{label}</dt>
      <dd className="text-[17px] font-extrabold tabular-nums">{value}</dd>
      {note && <dd className="text-[12px] text-faint-ink">{note}</dd>}
    </div>
  );
}

// Money left for spending, day by day: as usual (faint) and with the plan (plum).
export function PlanChart({ asUsual, plan, changed }: { asUsual: Rehearsal; plan: Rehearsal; changed: boolean }) {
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
        <text x={L} y={zero - 6} fontSize="12" fontWeight="800" className="fill-ink">₹0</text>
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


// ── the changes so far, and locking them in ─────────────────────────────────

export function YourPlan(props: {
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
          <span className="min-w-0"><T>Save the plan</T></span>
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
            <button type="button" disabled={saving} onClick={save} className={`${btn.primary} flex-1`}>{saving ? "Saving…" : "Yes, save it"}</button>
            <button type="button" disabled={saving} onClick={() => setConfirming(false)} className={btn.outline}>Back</button>
          </div>
        </div>
      )}
    </section>
  );
}

// ── the calendar ────────────────────────────────────────────────────────────

export function Calendar({ plan, picked, onPick }: { plan: Rehearsal; picked: string | null; onPick: (d: string | null) => void }) {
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

export function Habits({ plan, onChange }: { plan: Rehearsal; onChange: (c: Change) => void }) {
  return (
    <section aria-label="Habits" className={card}>
      <h2 className="text-xl font-extrabold"><T>Habits</T></h2>
      <p className="text-[14px] leading-snug text-muted-ink">Found in your bills from the last 3 months. Change one here, or ask in the chat.</p>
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
              {h.stopped ? "Stopped in your plan" : `${h.plannedVisits} time${h.plannedVisits === 1 ? "" : "s"} in ${plan.monthLabel} · about ${r0(h.amount)} each`}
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

export function Footer({ plan }: { plan: Rehearsal }) {
  if (!plan.enough) return null;
  return (
    <p className="text-center text-[13px] leading-normal text-faint-ink">
      Rehearsed from your bills of the last 3 months. Everyday small spending: {r0(plan.everydayPerDay)} a day.
      {plan.oneOffs.length > 0 && ` Left out as one-offs: ${plan.oneOffs.map((o) => `${o.label} ${r0(o.amount)} (${dayLabel(o.date)})`).join(", ")}.`}
      {" "}A rehearsal, not a promise: it shows what your usual pattern adds up to.
    </p>
  );
}

