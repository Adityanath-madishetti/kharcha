import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronDown, ChartColumn, RotateCw, TriangleAlert, Receipt } from "lucide-react";
import { AnalysisNote } from "@/components/kharcha/analysis-note";
import { Band } from "@/components/kharcha/band";
import { HelpLink } from "@/components/kharcha/help-link";
import { T } from "@/components/kharcha/lang";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { Screen, inr } from "@/components/kharcha/ui";
import { categoryColor } from "@/lib/categories";
import { monthName } from "@/lib/dates";
import { loadAnalysis, type AnalysisView } from "@/lib/analysis-data";
import { MOVED_MIN_LAST_ENTRIES, plainNote, type CapStatus, type Creep, type Findings, type Pace, type SmallOnes } from "@/lib/analysis";
import { currentUserId } from "@/lib/supabase/server";

// The Analysis tab (design: "Kharcha visual directions", Analysis frames).
// Every figure is worked out by lib/analysis.ts from the user's own bills,
// budget and Knows-you cards; only the note's wording comes from Sarvam 105B.
// Cards appear only when they have something true to say (D35).

const ord = (d: number) => `${d}${d % 100 >= 11 && d % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][d % 10] ?? "th")}`;
const r0 = (n: number) => inr(Math.round(n));
// First letter up, the rest as stored ("Sunflower oil", not CSS's "Sunflower Oil").
const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const shortMonth = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short" }).format(new Date(`${iso}T00:00:00Z`));
const card = "flex flex-col gap-3 rounded-[20px] border-2 border-ink bg-white p-4 shadow-khata";
const pill = "self-start rounded-full px-3 py-0.5 text-sm font-extrabold";
const smallPill = "rounded-[10px] px-2 text-[13px] font-extrabold";

export default async function AnalysisPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  if (!(await currentUserId())) redirect("/login");
  const view: AnalysisView = (await searchParams).m === "last" ? "last" : "this";
  const { findings: f, failed } = await loadAnalysis(view);
  const month = monthName(f.month.start);
  const p = f.pace;
  const early = p.state === "early";
  const subtitle = [
    f.closed ? "Finished month" : `${p.day} of ${p.daysInMonth} days`,
    p.budget != null ? `${r0(p.budget)} budget` : null,
  ].filter(Boolean).join(" · ");

  return (
    <Screen>
      <Band title="Analysis" subtitle={subtitle} right={<><MonthSwitch view={view} month={month} other={monthName(f.closed ? nextMonth(f.month.start) : f.month.prevStart)} /><HelpLink section="analysis" label="How Analysis works" /></>} />
      <main className="flex flex-1 flex-col gap-5 px-5 pt-1.5 pb-6">
        {failed && (
          <p role="alert" className="rounded-[14px] bg-notice px-3.5 py-3 text-[15px] font-medium text-notice-ink">
            Some of your data couldn&apos;t be read just now, so this may be incomplete. Try again in a moment.
          </p>
        )}
        <PaceCard f={f} month={month} view={view} />
        {!early && f.caps.length > 0 && <Caps caps={f.caps} closed={f.closed} />}
        {f.moved && <Moved f={f} />}
        {f.overpaid && <Overpaid f={f} />}
        {f.small && <Small s={f.small} closed={f.closed} />}
        {f.creep && <CreepCard c={f.creep} />}
        {f.where.length > 0 && <Where f={f} month={month} />}
        {early ? <NextUp f={f} /> : <Learning f={f} />}
        {f.counts.bills > 0 && (
          <p className="text-center text-[13px] leading-normal text-faint-ink">
            From {f.counts.bills} entr{f.counts.bills === 1 ? "y" : "ies"}
            {f.counts.scanned ? `, ${f.counts.scanned} scanned` : ""}
            {f.counts.withoutItems ? ` · ${f.counts.withoutItems} ${f.counts.withoutItems === 1 ? "has" : "have"} no item detail, so ${f.counts.withoutItems === 1 ? "it counts" : "they count"} in totals only` : ""}
          </p>
        )}
      </main>
      <BottomNav current="/analysis" />
    </Screen>
  );
}

function nextMonth(start: string) {
  const [y, m] = start.split("-").map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
}

// This month or last month. A <details> menu, so it works before any script loads.
function MonthSwitch({ view, month, other }: { view: AnalysisView; month: string; other: string }) {
  return (
    <details key={view} className="group relative flex-none">
      <summary
        aria-label={`Month: ${month}. Change month`}
        className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full border-2 border-marigold pr-3 pl-4 text-base font-extrabold text-marigold [&::-webkit-details-marker]:hidden"
      >
        {month}
        <ChevronDown className="size-4 transition group-open:rotate-180" strokeWidth={2.6} aria-hidden="true" />
      </summary>
      <div className="absolute top-full right-0 z-20 mt-2 flex w-56 flex-col overflow-hidden rounded-[14px] border-2 border-ink bg-white text-ink shadow-khata">
        <Link href="/analysis" aria-current={view === "this" ? "page" : undefined} className={`px-4 py-3 text-base font-bold whitespace-nowrap no-underline ${view === "this" ? "bg-blush text-plum" : "text-ink"}`}>
          {view === "this" ? month : other} <span className="text-[13px] font-medium text-muted-ink">· this month</span>
        </Link>
        <Link href="/analysis?m=last" aria-current={view === "last" ? "page" : undefined} className={`border-t-[1.5px] border-dashed border-line px-4 py-3 text-base font-bold whitespace-nowrap no-underline ${view === "last" ? "bg-blush text-plum" : "text-ink"}`}>
          {view === "last" ? month : other} <span className="text-[13px] font-medium text-muted-ink">· last month</span>
        </Link>
      </div>
    </details>
  );
}

// ---------- the headline ----------

function PaceCard({ f, month, view }: { f: Findings; month: string; view: AnalysisView }) {
  const p = f.pace;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const head =
    p.state === "over" ? { pill: "Over budget", cls: "bg-danger text-white", title: `${r0(p.projectedShort!)} over what you can spend` }
    : p.state === "runs_out" ? { pill: "Over pace", cls: "bg-notice text-notice-ink", title: `On pace to run out around the ${ord(p.runOutDay!)}` }
    : p.state === "on_track" ? { pill: "On track", cls: "bg-mint text-mint-ink", title: `On track. ${r0(p.left!)} left for ${plural(p.daysLeft, "day")}` }
    : p.state === "early" ? { pill: `Day ${p.day} of ${p.daysInMonth}`, cls: "bg-sand text-muted-ink", title: "Too early to call." }
    : p.state === "closed" ? (p.projectedShort
        ? { pill: "Over budget", cls: "bg-danger text-white", title: `${month} ended ${r0(p.projectedShort)} over` }
        : { pill: "Inside budget", cls: "bg-mint text-mint-ink", title: `${month} ended ${r0(p.left!)} inside` })
    : { pill: "No budget", cls: "bg-sand text-muted-ink", title: `No budget set for ${month}` };

  const sub =
    p.state === "over" ? `You've spent ${r0(p.spent)} of ${r0(p.budget!)}, with payments and goal saving still to keep aside.`
    : p.state === "runs_out" ? `${r0(Math.max(p.left!, 0))} left for ${plural(p.daysLeft, "day")}, but day-to-day spending runs at ${r0(p.rate ?? 0)} a day: about ${r0(p.projectedShort!)} short by the ${ord(p.daysInMonth)}.`
    : p.state === "on_track" ? `Day-to-day spending runs at ${r0(p.rate ?? 0)} a day, which the month can carry.`
    : p.state === "closed" ? `Spent ${r0(p.spent)} of ${r0(p.budget!)}${p.budget! - p.spent - (p.left ?? 0) > 0.5 ? `, with ${r0(p.budget! - p.spent - p.left!)} kept for goals` : ""}.`
    : p.state === "no_budget" ? `${r0(p.spent)} spent so far.`
    : null;

  const sameDay = Math.min(p.day, p.lastDaily.length);
  const lastAt = sameDay > 0 ? p.lastDaily[sameDay - 1] : 0;
  const nowAt = p.daily[p.day - 1] ?? 0;

  return (
    <section aria-label="Month pace" className={card}>
      <span className={`${pill} ${head.cls}`}><T inline>{head.pill}</T></span>
      <h2 className="text-[28px] leading-[1.15] font-extrabold">{head.title}</h2>
      {p.state === "early" ? (
        <>
          <p className="text-[34px] leading-none font-extrabold text-plum tabular-nums">
            {r0(p.spent)} <span className="text-lg text-muted-ink">so far</span>
          </p>
          {p.budget != null && (
            <div role="img" aria-label={`${r0(p.spent)} spent of a ${r0(p.budget)} budget, ${p.day} days into the month`} className="flex flex-col gap-1.5">
              <div className="relative h-3.5 rounded-full bg-sand">
                <div className="h-full rounded-full bg-plum" style={{ width: `${Math.min(100, (p.spent / p.budget) * 100)}%` }} />
                <span aria-hidden="true" className="absolute -top-1 h-[22px] w-0.5 bg-ink" style={{ left: `${(p.day / p.daysInMonth) * 100}%` }} />
              </div>
              <div className="flex justify-between text-[13px] text-muted-ink tabular-nums">
                <span>Day {p.day}</span>
                <span>Budget {r0(p.budget)}</span>
              </div>
            </div>
          )}
          <p className="text-[15px] leading-normal text-muted-ink">
            Kharcha needs about a week of bills before it can say how the month is going. Keep adding them as they come.
          </p>
        </>
      ) : (
        <>
          {sub && <p className="text-[15px] leading-snug font-medium text-muted-ink">{sub}</p>}
          {p.state === "no_budget" && !f.closed && <Link href="/" className="text-base font-bold">Set this month&apos;s budget</Link>}
          {p.budget != null && p.day >= 2 && <BurnUp p={p} />}
          {f.counts.lastMonth >= 3 && sameDay > 0 && !f.closed && (
            <p className="text-[15px] font-semibold text-muted-ink tabular-nums">
              By the {ord(sameDay)} last month: <b className="text-ink">{r0(lastAt)}</b> · now <b className="text-ink">{r0(nowAt)}</b>
            </p>
          )}
          <div className="border-t-[1.5px] border-dashed border-line pt-3">
            <AnalysisNote key={view} fallback={plainNote(f)} ask={f.driver != null} month={view} />
          </div>
        </>
      )}
    </section>
  );
}

// Cumulative spend this month (plum) against last month (faint), the budget,
// what's spendable after payments and goal saving, and the pace carried on:
// to the run-out point when the money won't last.
function BurnUp({ p }: { p: Pace }) {
  const W = 314, H = 176, L = 6, R = 14, T = 22, B = 30;
  const D = p.daysInMonth;
  const spendable = p.left != null ? p.spent + p.left : null;
  const projected = p.state === "on_track" && p.rate != null ? p.spent + p.rate * p.daysLeft : null;
  const runOut = p.state === "runs_out" && p.runOutDay && spendable != null ? { day: p.runOutDay, v: spendable } : null;
  const last = p.lastDaily.slice(0, D);
  const top = Math.max(p.budget ?? 0, ...p.daily, ...last, projected ?? 0, 1) * 1.06;
  const x = (d: number) => L + ((d - 1) / Math.max(D - 1, 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const pts = (vals: number[]) => vals.map((v, i) => `${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const tx = x(p.day), ty = y(p.spent);
  const base = H - B;
  const showSpendable = spendable != null && p.budget != null && spendable < p.budget - 1 && spendable > 0;
  // The spent label sits left of the dot, or below it when the run-out marker is close.
  const nearRunOut = runOut != null && x(runOut.day) - tx < 60;
  // "Last month" labels its line near the middle, on the side away from this
  // month's line, so it can't be read as naming the wrong one.
  const lastLabelI = Math.max(1, Math.round(last.length * 0.55)) - 1;
  const lastY = y(last[lastLabelI] ?? 0);
  const nowY = p.daily[lastLabelI] != null ? y(p.daily[lastLabelI]) : null;
  const lastLabelY = Math.min(base - 4, nowY == null || lastY >= nowY ? lastY + 16 : Math.max(T + 12, lastY - 8));
  // Otherwise the spent label goes above every line that passes today's dot.
  const lastAtToday = last[Math.min(p.day, last.length) - 1];
  // Otherwise above every line at today's dot when there's room under the
  // budget line, else below them all.
  const linesAtToday = [ty, lastAtToday != null ? y(lastAtToday) : ty, showSpendable ? y(spendable!) : ty];
  const above = Math.min(...linesAtToday) - 10;
  const below = Math.max(...linesAtToday) + 24;
  const roomAbove = above - 15 > (p.budget != null ? y(p.budget) + 4 : T);
  const spentLabelY = nearRunOut ? ty + 24 : roomAbove ? above : Math.min(below, base - 6);
  const label = `${r0(p.spent)} spent by day ${p.day}${p.budget != null ? ` of a ${r0(p.budget)} budget` : ""}${
    last.length > p.day - 1 && last[p.day - 1] != null ? `; last month by the same day, ${r0(last[Math.min(p.day, last.length) - 1])}` : ""
  }${runOut ? `. At this pace the money runs out around the ${ord(runOut.day)}` : projected != null ? `. At this pace about ${r0(projected)} by month end` : ""}.`;
  const endLabels = !p.daily.length ? [] : [
    tx - L > 44 ? <text key="a" x={L} y={H - 8} fontSize="12" className="fill-muted-ink">1</text> : null,
    W - R - tx > 50 ? <text key="b" x={W - R} y={H - 8} fontSize="12" textAnchor="end" className="fill-muted-ink">{D}</text> : null,
  ];
  return (
    <figure className="m-0 flex flex-col gap-1">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full overflow-visible">
      <line x1={L} y1={base} x2={W - R} y2={base} stroke="#E8CDB0" strokeWidth="1.5" />
      {p.budget != null && (
        <>
          <line x1={L} y1={y(p.budget)} x2={W - R} y2={y(p.budget)} stroke="#2A1A1F" strokeWidth="2" strokeDasharray="6 5" />
          <text x={L} y={y(p.budget) - 7} fontSize="13" fontWeight="800" className="fill-ink tabular-nums">Budget {r0(p.budget)}</text>
        </>
      )}
      {showSpendable && (
        <>
          <line x1={L} y1={y(spendable!)} x2={W - R} y2={y(spendable!)} stroke="#8A4B00" strokeWidth="1.5" strokeDasharray="2 4" />
        </>
      )}
      {last.length > 1 && (
        <>
          <polyline points={pts(last)} fill="none" stroke="#C9B3A8" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          <text x={x(lastLabelI + 1)} y={lastLabelY} fontSize="12" fontWeight="600" textAnchor="start" className="fill-muted-ink">Last month</text>
        </>
      )}
      {runOut && <line x1={tx} y1={ty} x2={x(runOut.day)} y2={y(runOut.v)} stroke="#9E1B4F" strokeWidth="2.5" strokeDasharray="3 5" strokeLinecap="round" />}
      {projected != null && <line x1={tx} y1={ty} x2={x(D)} y2={y(projected)} stroke="#0E6B63" strokeWidth="2.5" strokeDasharray="3 5" strokeLinecap="round" />}
      <polyline points={pts(p.daily)} fill="none" stroke="#9E1B4F" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      <line x1={tx} y1={T - 2} x2={tx} y2={base} stroke="#2A1A1F" strokeWidth="1" strokeDasharray="2 3" />
      <circle cx={tx} cy={ty} r="6" fill="#FFFFFF" stroke="#9E1B4F" strokeWidth="3" />
      <text x={tx - 10} y={spentLabelY} fontSize="15" fontWeight="800" textAnchor="end" className="fill-ink tabular-nums">{r0(p.spent)}</text>
      {runOut && (
        <>
          <circle cx={x(runOut.day)} cy={y(runOut.v)} r="7" fill="#FFE9C2" stroke="#B3261E" strokeWidth="2.5" />
          <text x={Math.min(x(runOut.day) + (nearRunOut ? 8 : 0), W - R)} y={y(runOut.v) - 12} fontSize="13" fontWeight="800" textAnchor={nearRunOut ? "end" : "middle"} className="fill-danger">~{ord(runOut.day)}</text>
        </>
      )}
      {endLabels}
      <text x={Math.min(Math.max(tx, L + 36), W - R - 36)} y={H - 8} fontSize="12" fontWeight="800" textAnchor="middle" className="fill-ink">
        {p.state === "closed" ? `${ord(p.day)}` : `Today, ${ord(p.day)}`}
      </text>
    </svg>
    {showSpendable && (
      <figcaption className="flex items-start gap-2 text-[13px] leading-snug text-muted-ink tabular-nums">
        <span aria-hidden="true" className="mt-2 w-5 flex-none border-t-2 border-dotted border-marigold-ink" />
        After payments &amp; goal saving: {r0(spendable!)}
      </figcaption>
    )}
    </figure>
  );
}

// ---------- spending caps ----------

function Caps({ caps, closed }: { caps: CapStatus[]; closed: boolean }) {
  return (
    <section aria-label="Spending caps" className={card}>
      <div className="flex flex-col">
        <h2 className="text-[19px] leading-tight font-extrabold text-plum"><T>Spending caps</T></h2>
        <span className="text-sm font-medium text-muted-ink">{closed ? "How each one ended" : "The black tick marks where an even pace would be today"}</span>
      </div>
      <div>
        {caps.map((c) => {
          const status =
            c.state === "over" ? { pill: "Over", pillCls: "bg-danger text-white", text: `Over by ${r0(c.spent - c.cap)}`, cls: "text-danger" }
            : c.state === "pace_over" ? { pill: "Over pace", pillCls: "bg-notice text-notice-ink", text: `On pace to pass it around the ${ord(c.passDay!)}`, cls: "text-notice-ink" }
            : { pill: "Inside", pillCls: "bg-mint text-mint-ink", text: closed ? "Stayed inside" : c.spent <= c.evenToday ? "Comfortably inside" : "Inside so far", cls: "text-mint-ink" };
          return (
            <div key={c.id} className="flex flex-col gap-1.5 border-b-[1.5px] border-dashed border-line py-2.5 last:border-b-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[17px] font-bold">{c.categoryLabel}</span>
                <span className="text-[15px] text-muted-ink tabular-nums"><b className="text-[17px] text-ink">{r0(c.spent)}</b> of {r0(c.cap)}</span>
              </div>
              <div className="relative h-3.5 rounded-full bg-sand" role="img" aria-label={`${r0(c.spent)} of ${r0(c.cap)}. Even pace today would be ${r0(c.evenToday)}.`}>
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, (c.spent / c.cap) * 100)}%`, background: c.state === "over" ? "#B3261E" : categoryColor(c.category) }} />
                {!closed && <span aria-hidden="true" className="absolute -top-1 h-[22px] w-[3px] rounded-sm bg-ink" style={{ left: `calc(${Math.min(100, (c.evenToday / c.cap) * 100)}% - 1px)` }} />}
              </div>
              <div className="flex items-center gap-2">
                <span className={`${smallPill} ${status.pillCls}`}><T inline>{status.pill}</T></span>
                <span className={`text-sm font-semibold ${status.cls}`}>{status.text}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ---------- what moved ----------

function Moved({ f }: { f: Findings }) {
  const m = f.moved!;
  const canSplit = (it: (typeof m.items)[number]) => it.fromPrice != null && it.fromQuantity != null && it.fromPrice >= 0 && it.fromQuantity >= 0;
  const anySplit = m.items.some(canSplit);
  const biggest = Math.max(...m.items.map((i) => i.rise), 1);
  return (
    <section aria-label="What moved" className={card}>
      <div className="flex flex-col">
        <h2 className="text-[19px] leading-tight font-extrabold text-plum"><T>What moved</T></h2>
        <span className="text-sm font-medium text-muted-ink">
          {f.closed ? `Against ${monthName(f.month.prevStart)}` : `Against the same ${f.month.day} days last month`}
        </span>
      </div>
      <div className="flex items-center gap-3 rounded-[14px] bg-cream p-3">
        <span aria-hidden="true" className="h-11 w-3 flex-none rounded-md" style={{ background: categoryColor(m.category) }} />
        <span className="flex flex-1 flex-col">
          <span className="text-[15px] font-semibold text-muted-ink">Rose the most</span>
          <span className="text-[19px] leading-tight font-extrabold">{m.categoryLabel}</span>
        </span>
        <span className="flex flex-col items-end tabular-nums">
          <span className="text-xl font-extrabold">{r0(m.now)}</span>
          <span className="text-sm text-muted-ink">vs {r0(m.before)}</span>
        </span>
      </div>
      {(m.shop || m.fees) && (
        <div className="flex flex-col gap-1 rounded-[14px] border-2 border-dashed border-line px-3 py-2.5 text-[15px] leading-snug">
          {m.shop && (
            <p>
              <b>{m.shop.name}</b>: <b className="tabular-nums">{m.shop.billsNow}</b> orders against <span className="tabular-nums">{m.shop.billsBefore}</span>
              <span className="text-muted-ink tabular-nums">
                {Math.abs(m.shop.avgNow - m.shop.avgBefore) <= Math.max(10, m.shop.avgBefore * 0.05)
                  ? `, about ${r0(m.shop.avgNow)} each both times. More often, not dearer.`
                  : `, about ${r0(m.shop.avgNow)} each against ${r0(m.shop.avgBefore)}.`}
              </span>
            </p>
          )}
          {m.fees && (
            <p className="text-muted-ink">
              Delivery and other fees: <b className="text-ink tabular-nums">{r0(m.fees.now)}</b> against <span className="tabular-nums">{r0(m.fees.before)}</span>
            </p>
          )}
        </div>
      )}
      {anySplit && (
        <div className="flex gap-4 text-[13px] font-semibold text-muted-ink">
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3.5 rounded-[3px] border-[1.5px] border-ink bg-marigold-soft" />Higher price</span>
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3.5 rounded-[3px] border-[1.5px] border-ink" style={{ background: "repeating-linear-gradient(135deg, #CDEFEA 0 4px, #9FDCD3 4px 6px)" }} />Bought more</span>
        </div>
      )}
      {m.items.length > 0 && (
        <div>
          {m.items.map((it) => (
            <div key={it.name} className="flex flex-col gap-1.5 border-b-[1.5px] border-dashed border-line py-2.5 last:border-b-0">
              <div className="flex items-baseline justify-between">
                <span className="text-[17px] font-bold">{cap1(it.name)}</span>
                <span className="text-[17px] font-extrabold text-danger tabular-nums">+{r0(it.rise)}</span>
              </div>
              {canSplit(it) ? (
                <>
                  <div
                    role="img"
                    aria-label={`${r0(it.fromPrice!)} from higher price, ${r0(it.fromQuantity!)} from buying more`}
                    className="flex h-[26px] min-w-[120px] overflow-hidden rounded-lg border-2 border-ink"
                    style={{ width: `${(it.rise / biggest) * 100}%` }}
                  >
                    {it.fromPrice! > 0 && <span className="bg-marigold-soft" style={{ flex: it.fromPrice! }} />}
                    {it.fromPrice! > 0 && it.fromQuantity! > 0 && <span className="w-0.5 bg-ink" />}
                    {it.fromQuantity! > 0 && <span style={{ flex: it.fromQuantity!, background: "repeating-linear-gradient(135deg, #CDEFEA 0 6px, #9FDCD3 6px 9px)" }} />}
                  </div>
                  <div className="flex gap-3.5 text-sm tabular-nums">
                    <span><b>{r0(it.fromPrice!)}</b> <span className="text-muted-ink">from price</span></span>
                    <span><b>{r0(it.fromQuantity!)}</b> <span className="text-muted-ink">from buying more</span></span>
                  </div>
                </>
              ) : (
                <span className="text-sm text-muted-ink tabular-nums">
                  {r0(it.before)} → {r0(it.now)}
                  {it.fromPrice != null && it.fromQuantity != null ? (it.fromPrice > 0 ? ", mostly a higher price" : ", mostly buying more") : ""}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------- paid more than usual ----------

function Overpaid({ f }: { f: Findings }) {
  const o = f.overpaid!;
  const t = o.top;
  return (
    <section aria-label="Paid more than usual" className={card}>
      <h2 className="text-[19px] leading-tight font-extrabold text-plum"><T>Paid more than usual</T></h2>
      <p className="text-[17px] font-semibold">
        <b className="text-[22px] tabular-nums">{r0(o.total)} more</b> than your usual on {o.items} purchase{o.items === 1 ? "" : "s"}
      </p>
      <div className="flex flex-col gap-2 rounded-[14px] bg-notice p-3 text-notice-ink">
        <span className="text-[17px] font-extrabold">{cap1(t.name)}</span>
        <div className="grid grid-cols-2 gap-2 tabular-nums">
          <div className="flex flex-col rounded-[10px] border-2 border-danger bg-white px-2.5 py-2">
            <span className="text-[22px] font-extrabold">{inr(t.paid)}<span className="text-sm">{t.per}</span></span>
            {t.shop && <span className="text-sm leading-tight font-semibold break-words">{t.shop}</span>}
            <span className="text-xs font-extrabold text-danger">You paid this</span>
          </div>
          <div className="flex flex-col rounded-[10px] border-2 border-mint-ink bg-white px-2.5 py-2">
            <span className="text-[22px] font-extrabold">{inr(t.usual)}<span className="text-sm">{t.per}</span></span>
            <span className="text-sm leading-tight font-semibold break-words">{t.usualShop ?? (t.shop ? "Same shop" : "Before")}</span>
            <span className="text-xs font-extrabold text-mint-ink">Your usual</span>
          </div>
        </div>
      </div>
      {o.others.length > 0 && (
        <p className="text-[15px] text-muted-ink">
          Also {o.others.length === 1 ? o.others[0] : `${o.others.slice(0, -1).join(", ")} and ${o.others[o.others.length - 1]}`}.
        </p>
      )}
    </section>
  );
}

// ---------- the small ones ----------

function Small({ s, closed }: { s: SmallOnes; closed: boolean }) {
  const DOTS = 33;
  const shown = Math.min(s.count, DOTS);
  return (
    <section aria-label="The small ones" className={card}>
      <h2 className="text-[19px] leading-tight font-extrabold text-plum"><T>The small ones</T></h2>
      <div role="img" aria-label={`${s.name}, ${s.count} times`} className="flex flex-wrap gap-1">
        {Array.from({ length: shown }, (_, i) => (
          <span key={i} className="size-5 rounded-full border-[1.5px] border-marigold-ink/70 bg-marigold-soft" />
        ))}
        {s.count > DOTS && <span className="self-center pl-1 text-sm font-bold text-muted-ink">+{s.count - DOTS}</span>}
      </div>
      <p className="flex flex-wrap items-baseline gap-1.5 text-[17px] tabular-nums">
        <span className="font-bold">{cap1(s.name)}</span>
        <span className="text-muted-ink">{s.count} ×</span>
        <span className="font-bold">{s.same ? "" : <span className="font-medium text-muted-ink">about </span>}{r0(s.usual)}</span>
        <span className="text-muted-ink">{s.same ? "=" : "→"}</span>
        <span className="text-2xl font-extrabold text-plum">{r0(s.total)}</span>
        <span className="text-muted-ink">{closed ? "that month" : "this month"}</span>
      </p>
      {s.goalPct != null && s.goalPct >= 1 && (
        <p className="text-[15px] text-muted-ink">
          That&apos;s {s.goalPct}% of what you set aside for {s.goalLabel ?? "your goals"} {closed ? "that month" : "this month"}.
        </p>
      )}
    </section>
  );
}

// ---------- price creep ----------

function CreepCard({ c }: { c: Creep }) {
  const W = 290, H = 104;
  const prices = c.series.map((s) => s.price);
  const lo = Math.min(...prices), hi = Math.max(...prices);
  const xs = c.series.map((_, i) => (c.series.length === 1 ? W / 2 : 24 + (i * (W - 48)) / (c.series.length - 1)));
  const ys = prices.map((v) => 62 - ((v - lo) / Math.max(hi - lo, 1)) * 42);
  return (
    <section aria-label="Price creep" className={card}>
      <h2 className="text-[19px] leading-tight font-extrabold text-plum"><T>Price creep</T></h2>
      <p className="text-[17px] font-semibold tabular-nums">
        <span>{cap1(c.name)}</span> <b>{inr(c.first.price)}{c.per}</b> in {shortMonth(c.first.month)} → <b>{inr(c.latest.price)}{c.per}</b> now{" "}
        <span className="rounded-[10px] bg-notice px-2 font-extrabold text-notice-ink">+{c.pct}%</span>
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${c.name} price${c.per}: ${c.series.map((s) => `${r0(s.price)} in ${monthName(s.month)}`).join(", ")}`}
        className="block h-auto w-full max-w-[290px]"
      >
        <polyline points={xs.map((x, i) => `${x},${ys[i]}`).join(" ")} fill="none" stroke="#9E1B4F" strokeWidth="3" strokeLinejoin="round" />
        {c.series.map((s, i) => (
          <g key={s.month}>
            <circle cx={xs[i]} cy={ys[i]} r="5" fill="#FFFFFF" stroke="#9E1B4F" strokeWidth="3" />
            <text x={xs[i]} y={96} textAnchor="middle" fontSize="12" className="fill-muted-ink">{shortMonth(s.month)}</text>
            <text x={xs[i]} y={ys[i] - 12} textAnchor="middle" fontSize="13" fontWeight="800" className="fill-ink">{r0(s.price)}</text>
          </g>
        ))}
      </svg>
    </section>
  );
}

// ---------- where it went ----------

function Where({ f, month }: { f: Findings; month: string }) {
  const showLast = f.counts.lastMonth >= 3;
  const top = Math.max(...f.where.map((c) => Math.max(c.amount, showLast ? c.lastSameDay : 0)), 1);
  return (
    <section aria-label="Where it went" className={card}>
      <div className="flex flex-col">
        <h2 className="text-[19px] leading-tight font-extrabold text-plum"><T>Where it went</T></h2>
        <span className="text-sm font-medium text-muted-ink">{f.closed ? month : f.pace.state === "early" ? `First ${f.month.day} days` : "This month so far"}</span>
      </div>
      {showLast && <span className="text-[13px] text-muted-ink">Black tick: {f.closed ? "the month before" : "last month, same days"}</span>}
      <div>
        {f.where.map((c) => {
          const diff = Math.round(c.amount - c.lastSameDay);
          return (
            <div key={c.key} className="flex flex-col gap-[5px] py-[7px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-base font-semibold">{c.label}</span>
                <span className="flex items-baseline gap-2 tabular-nums">
                  {showLast && (
                    <span className={`text-[13px] font-bold ${Math.abs(diff) < 1 ? "text-muted-ink" : diff > 0 ? "text-danger" : "text-mint-ink"}`}>
                      {Math.abs(diff) < 1 ? "same" : `${diff > 0 ? "+" : "−"}${r0(Math.abs(diff))}`}
                    </span>
                  )}
                  <b className="text-base">{r0(c.amount)}</b>
                </span>
              </div>
              <div role="img" aria-label={`${c.label}: ${r0(c.amount)}${showLast ? `, last month ${r0(c.lastSameDay)}` : ""}`} className="relative h-3 rounded-full bg-sand">
                <div className="h-full rounded-full" style={{ width: `${(c.amount / top) * 100}%`, background: c.color }} />
                {showLast && c.lastSameDay > 0 && (
                  <span aria-hidden="true" className="absolute -top-1 h-5 w-[3px] rounded-sm bg-ink" style={{ left: `calc(${(c.lastSameDay / top) * 100}% - 1px)` }} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ---------- what's still to come ----------

function upcoming(f: Findings) {
  const out: { key: string; icon: typeof ChartColumn; title: string; when: string }[] = [];
  if (f.pace.state === "early") out.push({ key: "pace", icon: ChartColumn, title: "Month pace and a forecast", when: "After about 7 days of bills" });
  if (!f.moved && f.counts.lastMonth < MOVED_MIN_LAST_ENTRIES)
    out.push({ key: "moved", icon: RotateCw, title: "What moved", when: `Once last month has ${MOVED_MIN_LAST_ENTRIES} entries to compare with (it has ${f.counts.lastMonth})` });
  if (!f.overpaid && f.counts.repeatItems === 0) out.push({ key: "paid", icon: TriangleAlert, title: "Paid more than usual", when: "Once you've bought the same item a few times on scanned bills" });
  if (!f.small) out.push({ key: "small", icon: Receipt, title: "The small ones", when: "When a small spend repeats a few times" });
  return out;
}

function NextUp({ f }: { f: Findings }) {
  const items = upcoming(f);
  return (
    <section aria-label="Coming up" className={card}>
      <h2 className="text-[19px] leading-tight font-extrabold text-plum">What shows up here next</h2>
      <p className="text-[15px] leading-normal text-muted-ink">Each card appears only when your bills give it something true to say.</p>
      <div>
        {items.map(({ key, icon: Icon, title, when }) => (
          <div key={key} className="flex items-start gap-3 border-b-[1.5px] border-dashed border-line py-3 last:border-b-0">
            <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-sand text-muted-ink"><Icon className="size-5" aria-hidden="true" /></span>
            <span className="flex flex-col">
              <span className="text-base font-bold">{title}</span>
              <span className="text-sm text-muted-ink">{when}</span>
            </span>
          </div>
        ))}
      </div>
      {f.caps.length === 0 && (
        <div className="flex items-center justify-between gap-2.5 pt-1">
          <span className="text-[15px] font-semibold">No spending caps yet</span>
          <Link href="/knows" className="text-[15px] font-bold">Set one</Link>
        </div>
      )}
    </section>
  );
}

function Learning({ f }: { f: Findings }) {
  const items = upcoming(f).filter((i) => i.key === "moved" || i.key === "paid");
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-0.5 rounded-[14px] border-2 border-dashed border-line px-3.5 py-3">
      <span className="text-sm font-extrabold text-muted-ink">Still learning</span>
      {items.map((i) => (
        <span key={i.key} className="text-sm text-muted-ink">{i.title}: {i.when.charAt(0).toLowerCase() + i.when.slice(1)}.</span>
      ))}
    </div>
  );
}
