"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarRange, ChevronDown, X } from "lucide-react";
import { monthName } from "@/lib/dates";
import type { KnowledgeRow } from "@/lib/knowledge";
import { mergeChanges, outlook, planNoteLabel, rehearse, type Change, type RBill } from "@/lib/rehearse";
import { Calendar, dayLabel, Footer, Habits, MonthTabs, Outlook, r0, YourPlan } from "./plan-month";
import { PlanChat } from "./plan-chat";

// The Plan tab: a chat with Kharcha (Sarvam 105B with tools, components/
// kharcha/plan-chat.tsx), opening on how the month looks. The month itself is
// worked out in the browser by lib/rehearse.ts from the user's own bills and
// Knows-you cards, so a plan change moves it at once. Plan changes stay on this
// phone until "Save the plan" (D44, D45).

export function PlanScreen(props: {
  userId: string;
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
  // Kept per account: another person signing in on this phone never sees it.
  const storeKey = `kharcha-plan:${props.userId}:${month}`;
  // `changes`: not saved yet. `kept`: habit changes already saved (they live
  // in a "Plan for <month>" note on Knows you, and here on this phone).
  const [changes, setChanges] = useState<Change[]>([]);
  const [kept, setKept] = useState<Change[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [details, setDetails] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 5000);
    return () => clearTimeout(t);
  }, [saved]);

  useEffect(() => {
    try {
      // Drop what other accounts (or the old, unscoped key) left on this phone.
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && (/^kharcha-plan-\d/.test(k) || (k.startsWith("kharcha-plan:") && !k.startsWith(`kharcha-plan:${props.userId}:`)))) localStorage.removeItem(k);
      }
      const raw = JSON.parse(localStorage.getItem(storeKey) ?? "null");
      // Browser storage can only be read after hydration, so these setStates belong in the effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(raw?.changes)) setChanges(mergeChanges(raw.changes));
      if (Array.isArray(raw?.kept)) setKept(mergeChanges(raw.kept));
    } catch {}
    setLoaded(true);
  }, [storeKey, props.userId]);
  useEffect(() => {
    if (!loaded) return;
    try {
      if (changes.length || kept.length) localStorage.setItem(storeKey, JSON.stringify({ changes, kept }));
      else localStorage.removeItem(storeKey);
    } catch {}
  }, [changes, kept, loaded, storeKey]);
  useEffect(() => {
    if (!sheet) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [sheet]);

  const all = useMemo(() => mergeChanges([...kept, ...changes]), [kept, changes]);
  const asUsual = useMemo(() => rehearse({ today, month, budget, bills, knowledge, useCaps: true }), [today, month, budget, bills, knowledge]);
  const plan = useMemo(() => rehearse({ today, month, budget, bills, knowledge, changes: all, useCaps: true }), [today, month, budget, bills, knowledge, all]);
  const changed = all.length > 0;
  const savedNote = useMemo(() => {
    const row = knowledge.find((r) => r.kind === "context" && r.label === planNoteLabel(month));
    return row ? { label: row.label!, text: row.raw_text.replace(/^From your plan for [^:]+:\s*/, "") } : null;
  }, [knowledge, month]);
  const addChange = (c: Change) => setChanges((list) => mergeChanges([...list, c]));

  // Why this month: say it plainly when we skipped ahead.
  const thisMonth = today.slice(0, 7) === month.slice(0, 7);
  const daysLeftNow = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate() - Number(today.slice(8, 10)) + 1;
  const why = thisMonth
    ? `Below is my forecast for the rest of ${monthName(month)}: what will probably happen to your money if you keep spending the way you did over the last 3 months.`
    : `${monthName(today)} has only ${daysLeftNow} day${daysLeftNow === 1 ? "" : "s"} left, so below I've made a forecast for ${monthName(month)}: what will probably happen to your money if you keep spending the way you did over the last 3 months. ${monthName(month)} hasn't happened yet, so these are guesses, not bills.`;

  const intro = (
    <div className="flex flex-col gap-2.5">
      <div className="mr-6 rounded-[18px] rounded-bl-[4px] border-[1.5px] border-line bg-white px-3.5 py-2.5 text-[16px] leading-snug">
        <p>
          Hi! Ask me anything about your money, in any language, by typing in the box at the bottom or tapping the mic. I read your own bills to answer. I can also check a bill line by line, look up prices and rules on the web, and help you plan the month. Asking never changes anything.
        </p>
        <p className="mt-1.5">{why}</p>
        <p className="mt-1.5 text-[14px] text-muted-ink">
          New here? <Link href="/help?from=plan#plan" className="font-bold text-plum">Read how the Plan tab works</Link>.
        </p>
      </div>
      <Outlook asUsual={asUsual} plan={plan} changed={changed} budgetFrom={props.budgetFrom} />
      <button type="button" onClick={() => setDetails((d) => !d)} aria-expanded={details} className="inline-flex items-center gap-2 self-start rounded-full border-2 border-plum bg-white px-3.5 py-1.5 text-[14px] font-extrabold text-plum hover:bg-blush/40">
        <CalendarRange className="size-4" aria-hidden="true" />
        {details ? `Hide the day-by-day view` : `See ${monthName(month)} day by day, and your regular spending`}
        <ChevronDown className={`size-4 transition-transform ${details ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {details && (
        <div className="flex flex-col gap-4">
          <Calendar plan={plan} picked={picked} onPick={setPicked} />
          {plan.habits.length > 0 && <Habits plan={plan} changes={changes} onChange={addChange} />}
          <Footer plan={plan} />
        </div>
      )}
      {!kept.length && savedNote && (
        <p className="rounded-[14px] border-[1.5px] border-line bg-white px-3.5 py-3 text-[14px] leading-snug text-muted-ink">
          <b className="text-ink">{savedNote.label}</b> is saved on Knows you: {savedNote.text}. It was saved on another phone or browser, so this month view doesn&apos;t include those habit changes.
        </p>
      )}
    </div>
  );

  const planBar = saved ? (
    <p role="status" className="rounded-[14px] bg-mint px-3.5 py-2.5 text-[14px] font-bold text-mint-ink">Plan saved to Knows you. Ask and Home now take it into account.</p>
  ) : changed ? (
    <button type="button" onClick={() => setSheet(true)} className="flex items-center gap-2.5 rounded-[14px] border-2 border-plum bg-white px-3 py-2 text-left hover:bg-blush/30">
      <span className="flex size-8 flex-none items-center justify-center rounded-full bg-plum text-[14px] font-extrabold text-white">{all.length}</span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-[14px] font-extrabold text-ink">Your plan for {monthName(month)}{changes.length ? " · not saved yet" : " · saved"}</span>
        <span className="block text-[13px] text-muted-ink">{plan.runOut ? `Runs out on ${dayLabel(plan.runOut)}` : plan.endBalance != null ? `${r0(plan.endBalance)} left at the end` : outlook(plan)}</span>
      </span>
      <span className="flex-none rounded-full bg-plum px-3 py-1 text-[13px] font-extrabold text-white">{changes.length ? "Review & save" : "View"}</span>
    </button>
  ) : null;

  return (
    <div className="flex flex-1 flex-col gap-4">
      {props.months.length > 1 && <MonthTabs months={props.months} month={month} />}
      <PlanChat userId={props.userId} month={month} changes={all} onChange={addChange} intro={intro} planBar={planBar} />

      {sheet && changed && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40" onClick={() => setSheet(false)}>
          <div role="dialog" aria-modal="true" aria-label="Your plan" onClick={(e) => e.stopPropagation()} className="flex max-h-[85dvh] w-full max-w-[480px] flex-col gap-3 overflow-y-auto rounded-t-[24px] bg-cream p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-bold text-muted-ink">{monthName(month)} {month.slice(0, 4)}</p>
              <button type="button" autoFocus onClick={() => setSheet(false)} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-sand">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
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
                setSheet(false);
                setSaved(true);
                router.refresh();
              }}
            />
            <Outlook asUsual={asUsual} plan={plan} changed={changed} budgetFrom={props.budgetFrom} />
          </div>
        </div>
      )}
    </div>
  );
}
