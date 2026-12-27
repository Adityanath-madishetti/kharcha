import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Tag } from "lucide-react";
import { AnalysisNote } from "@/components/kharcha/analysis-note";
import { Band } from "@/components/kharcha/band";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { Screen, inr } from "@/components/kharcha/ui";
import { categoryColor } from "@/lib/categories";
import { monthName } from "@/lib/dates";
import { loadAnalysis } from "@/lib/analysis-data";
import { MOVED_MIN_LAST_ENTRIES, plainNote, type CapStatus, type Findings, type Pace } from "@/lib/analysis";
import { currentUserId } from "@/lib/supabase/server";

// The Analysis tab. Every figure here is worked out by lib/analysis.ts from
// the user's own bills, budget and Knows-you cards; only the note's wording
// comes from Sarvam 105B. Cards appear only when they have something true to
// say (D35).

const ord = (d: number) => `${d}${d % 100 >= 11 && d % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][d % 10] ?? "th")}`;
const r0 = (n: number) => inr(Math.round(n));
const card = "flex flex-col gap-2.5 rounded-[20px] border-2 border-ink bg-white p-4 shadow-khata";

export default async function AnalysisPage() {
  if (!(await currentUserId())) redirect("/login");
  const { findings: f, failed } = await loadAnalysis();
  const month = monthName(f.month.start);

  return (
    <Screen>
      <Band title="Analysis" subtitle={`${month} · day ${f.month.day} of ${f.month.daysInMonth}`} />
      <main className="flex flex-1 flex-col gap-5 px-5 pt-2.5 pb-6">
        {failed && (
          <p role="alert" className="rounded-[14px] bg-notice px-3.5 py-3 text-[15px] font-medium text-notice-ink">
            Some of your data couldn&apos;t be read just now, so this may be incomplete. Pull to refresh in a moment.
          </p>
        )}
        <PaceCard f={f} month={month} />
        {f.caps.length > 0 && <Caps caps={f.caps} />}
        {f.moved && <Moved f={f} />}
        {f.overpaid && <Overpaid f={f} />}
        {f.where.length > 0 && <Where f={f} month={month} />}
        <Footer f={f} />
      </main>
      <BottomNav current="/analysis" />
    </Screen>
  );
}

// ---------- the headline ----------

function PaceCard({ f, month }: { f: Findings; month: string }) {
  const p = f.pace;
  const head =
    p.state === "over" ? { tone: "text-danger", pill: "Over", pillCls: "bg-danger text-white", title: `${r0(p.projectedShort!)} over what you can spend` }
    : p.state === "runs_out" ? { tone: "text-plum-deep", pill: "Running hot", pillCls: "bg-notice text-notice-ink", title: `On pace to run out around the ${ord(p.runOutDay!)}` }
    : p.state === "on_track" ? { tone: "text-mint-ink", pill: "On track", pillCls: "bg-mint text-mint-ink", title: `${r0(p.left!)} left for ${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"}` }
    : p.state === "early" ? { tone: "text-ink", pill: "Early days", pillCls: "bg-sand text-muted-ink", title: `Day ${p.day}. Too early to call` }
    : { tone: "text-ink", pill: "No budget", pillCls: "bg-sand text-muted-ink", title: `No budget set for ${month}` };

  const sub =
    p.state === "over" ? `You've spent ${r0(p.spent)} of ${r0(p.budget!)}, with payments and goal saving still to keep aside.`
    : p.state === "runs_out" ? `${r0(Math.max(p.left!, 0))} left for ${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"}, but day-to-day spending runs at ${r0(p.rate ?? 0)} a day: about ${r0(p.projectedShort!)} short by the ${ord(p.daysInMonth)}.`
    : p.state === "on_track" ? `Day-to-day spending is ${r0(p.rate ?? 0)} a day, which the month can carry.`
    : p.state === "early" ? `${r0(p.spent)} so far across ${p.entries} entr${p.entries === 1 ? "y" : "ies"}. A pace shows from the 7th, once there are 5 entries.`
    : `${r0(p.spent)} spent so far. Set a budget on Khata to see your pace.`;

  // Same day last month, for the comparison line (clamped to that month's length).
  const sameDay = Math.min(p.day, p.lastDaily.length);
  const lastAt = sameDay > 0 ? p.lastDaily[sameDay - 1] : 0;
  const nowAt = p.daily[p.day - 1] ?? 0;

  return (
    <section aria-label="This month's pace" className={card}>
      <span className={`self-start rounded-full px-2.5 py-0.5 text-[13px] font-extrabold ${head.pillCls}`}>{head.pill}</span>
      <h2 className={`text-[26px] leading-[1.1] font-extrabold ${head.tone}`}>{head.title}</h2>
      <p className="text-[15px] leading-snug font-medium text-muted-ink">{sub}</p>
      {p.state === "no_budget" && (
        <Link href="/" className="text-base font-bold">Set this month&apos;s budget</Link>
      )}
      {p.budget != null && p.day >= 2 && <BurnUp p={p} />}
      {f.counts.lastMonth >= 3 && sameDay > 0 && (
        <p className="text-[14px] font-semibold text-ink tabular-nums">
          By the {ord(sameDay)} last month: {r0(lastAt)} <span className="text-faint-ink">·</span> now {r0(nowAt)}
        </p>
      )}
      <AnalysisNote fallback={plainNote(f)} ask={f.driver != null} />
    </section>
  );
}

// Cumulative spend this month (plum), last month (faint), the budget, and,
// once there's a pace, a dotted line carrying today's pace to month end.
function BurnUp({ p }: { p: Pace }) {
  const W = 320, H = 140, L = 4, R = 4, T = 18, B = 22;
  const D = p.daysInMonth;
  const spendable = p.left != null ? p.spent + p.left : null; // budget minus payments and goal saving
  const projected = (p.state === "runs_out" || p.state === "on_track") && p.rate != null ? p.spent + p.rate * (D - p.day) : null;
  const last = p.lastDaily.slice(0, D);
  const top = Math.max(p.budget ?? 0, ...p.daily, ...last, projected ?? 0, 1) * 1.08;
  const x = (d: number) => L + ((d - 1) / Math.max(D - 1, 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const label = `Chart: ${r0(p.spent)} spent by day ${p.day}${p.budget != null ? ` against a ${r0(p.budget)} budget` : ""}${
    projected != null ? `; at this pace about ${r0(projected)} by the ${ord(D)}` : ""
  }.`;
  return (
    <figure className="m-0 flex flex-col gap-1">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full overflow-visible">
        {p.budget != null && (
          <g>
            <line x1={L} x2={W - R} y1={y(p.budget)} y2={y(p.budget)} stroke="#2A1A1F" strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={W - R} y={y(p.budget) - 4} textAnchor="end" className="fill-ink text-[12px] font-bold">Budget {r0(p.budget)}</text>
          </g>
        )}
        {spendable != null && p.budget != null && spendable < p.budget - 1 && spendable > 0 && (
          <g>
            <line x1={L} x2={W - R} y1={y(spendable)} y2={y(spendable)} stroke="#8A4B00" strokeWidth="1.25" strokeDasharray="2 3" />
            <text x={L} y={y(spendable) - 4} className="fill-marigold-ink text-[12px] font-bold">After payments &amp; goals {r0(spendable)}</text>
          </g>
        )}
        {last.length > 1 && <path d={line(last)} fill="none" stroke="#D9C3A8" strokeWidth="2.5" strokeLinejoin="round" />}
        {projected != null && (
          <line
            x1={x(p.day)} y1={y(p.spent)} x2={x(D)} y2={y(projected)}
            stroke={p.state === "runs_out" ? "#B3261E" : "#0E6B63"} strokeWidth="2" strokeDasharray="1 4" strokeLinecap="round"
          />
        )}
        <path d={line(p.daily)} fill="none" stroke="#9E1B4F" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(p.day)} cy={y(p.spent)} r="4" fill="#9E1B4F" stroke="#fff" strokeWidth="1.5" />
        {/* Day labels: "Today" sits under today's dot; the 1st and month-end
            labels drop out when today is close enough to collide with them. */}
        {x(p.day) - L > 52 && <text x={L} y={H - 4} className="fill-faint-ink text-[12px] font-semibold">1st</text>}
        <text
          x={Math.min(Math.max(x(p.day), L + 18), W - R - 18)} y={H - 4} textAnchor="middle"
          className="fill-ink text-[12px] font-bold"
        >Today</text>
        {W - R - x(p.day) > 52 && <text x={W - R} y={H - 4} textAnchor="end" className="fill-faint-ink text-[12px] font-semibold">{ord(D)}</text>}
      </svg>
      <figcaption className="flex flex-wrap gap-x-3.5 gap-y-1 text-[12.5px] font-medium text-muted-ink">
        <span className="flex items-center gap-1.5"><span className="h-[3px] w-4 rounded bg-plum" />This month</span>
        {last.length > 1 && <span className="flex items-center gap-1.5"><span className="h-[3px] w-4 rounded bg-edge" />Last month</span>}
        {projected != null && <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dotted border-ink" />At this pace</span>}
      </figcaption>
    </figure>
  );
}

// ---------- spending caps ----------

function Caps({ caps }: { caps: CapStatus[] }) {
  return (
    <section aria-label="Spending caps" className={card}>
      <h2 className="text-[19px] font-extrabold text-plum">Your limits</h2>
      {caps.map((c) => {
        const pct = Math.min(100, (c.spent / c.cap) * 100);
        const tick = Math.min(100, (c.evenToday / c.cap) * 100);
        const status =
          c.state === "over" ? { text: `over by ${r0(c.spent - c.cap)}`, cls: "text-danger" }
          : c.state === "pace_over" ? { text: `on pace to pass it around the ${ord(c.passDay!)}`, cls: "text-marigold-ink" }
          : { text: "inside the limit", cls: "text-mint-ink" };
        return (
          <div key={c.id} className="flex flex-col gap-1.5 border-b-2 border-dashed border-line pb-2.5 last:border-b-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-3 text-base">
              <span className="font-semibold">{c.categoryLabel}</span>
              <span className="tabular-nums"><b>{r0(c.spent)}</b> <span className="text-[13px] font-medium text-muted-ink">of {r0(c.cap)}</span></span>
            </div>
            <div className="relative h-3.5 rounded-full bg-sand" role="img" aria-label={`${r0(c.spent)} of ${r0(c.cap)}; an even pace would be ${r0(c.evenToday)} by today`}>
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c.state === "over" ? "#B3261E" : categoryColor(c.category) }} />
              <span className="absolute -top-1 -bottom-1 w-[3px] rounded bg-ink" style={{ left: `calc(${tick}% - 1.5px)` }} />
            </div>
            <span className={`text-[13.5px] font-bold ${status.cls}`}>{status.text}</span>
          </div>
        );
      })}
      <p className="text-[12.5px] font-medium text-muted-ink">The black tick is where an even pace would be by today.</p>
    </section>
  );
}

// ---------- what moved ----------

function Moved({ f }: { f: Findings }) {
  const m = f.moved!;
  return (
    <section aria-label="What moved" className={card}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[19px] font-extrabold text-plum">What moved</h2>
        <span className="text-[13px] font-medium text-muted-ink">vs the same days last month</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="flex size-10 flex-none items-center justify-center rounded-xl text-white" style={{ background: categoryColor(m.category) }}>
          <ArrowUpRight className="size-6" aria-hidden="true" />
        </span>
        <p className="text-[17px] leading-snug">
          <b>{m.categoryLabel}</b> <span className="tabular-nums">{r0(m.now)}</span>{" "}
          <span className="text-muted-ink tabular-nums">vs {r0(m.before)}</span>{" "}
          <b className="text-danger tabular-nums">+{r0(m.rise)}</b>
        </p>
      </div>
      {m.items.map((it) => {
        const split = it.fromPrice != null && it.fromQuantity != null && it.fromPrice > 0 && it.fromQuantity > 0;
        return (
          <div key={it.name} className="flex flex-col gap-1.5 border-t-2 border-dashed border-line pt-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold capitalize">{it.name}</span>
              <span className="tabular-nums"><b className="text-danger">+{r0(it.rise)}</b> <span className="text-[13px] text-muted-ink">{r0(it.before)} → {r0(it.now)}</span></span>
            </div>
            {split ? (
              <>
                <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label={`${r0(it.fromPrice!)} from higher prices, ${r0(it.fromQuantity!)} from buying more`}>
                  <span className="bg-danger" style={{ flex: it.fromPrice! }} />
                  <span className="border-l-2 border-white bg-marigold" style={{ flex: it.fromQuantity! }} />
                </div>
                <div className="flex gap-4 text-[13px] font-semibold">
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-danger" />{r0(it.fromPrice!)} from price</span>
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-marigold" />{r0(it.fromQuantity!)} from buying more</span>
                </div>
              </>
            ) : it.fromPrice != null && it.fromQuantity != null ? (
              <span className="text-[13px] font-semibold text-muted-ink">{it.fromPrice > 0 ? "Mostly because it cost more each time" : "Mostly because you bought more of it"}</span>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

// ---------- paid more than usual ----------

function Overpaid({ f }: { f: Findings }) {
  const o = f.overpaid!;
  const t = o.top;
  return (
    <section aria-label="Paid more than usual" className={card}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[19px] font-extrabold text-plum">Paid more than usual</h2>
        <Tag className="size-5 flex-none text-plum" aria-hidden="true" />
      </div>
      <p className="text-[17px] leading-snug">
        <b className="text-danger tabular-nums">{r0(o.total)}</b> more than your usual prices, on {o.items} item{o.items === 1 ? "" : "s"} this month.
      </p>
      <div className="flex flex-col gap-1 rounded-[14px] bg-cream px-3.5 py-2.5">
        <span className="font-semibold capitalize">{t.name}</span>
        <span className="text-[15px] tabular-nums">
          <b className="text-danger">{inr(t.paid)}{t.per}</b>{t.shop ? ` at ${t.shop}` : ""}
          <span className="text-muted-ink"> vs </span>
          <b className="text-mint-ink">{inr(t.usual)}{t.per}</b>{t.usualShop ? ` at ${t.usualShop}` : " usually"}
        </span>
      </div>
    </section>
  );
}

// ---------- where it went ----------

function Where({ f, month }: { f: Findings; month: string }) {
  const total = f.where.reduce((s, c) => s + c.amount, 0);
  const top = Math.max(...f.where.map((c) => Math.max(c.amount, c.lastSameDay)), 1);
  const showLast = f.counts.lastMonth >= 3;
  return (
    <section aria-label="Where it went" className="flex flex-col">
      <div className="mb-0.5 flex items-baseline justify-between">
        <h2 className="text-[19px] font-extrabold text-plum">Where {r0(total)} went</h2>
        <span className="text-[13px] font-medium text-muted-ink">{month} so far</span>
      </div>
      {f.where.map((c) => (
        <div key={c.key} className="flex flex-col gap-1.5 py-[7px]">
          <div className="flex items-baseline justify-between text-base">
            <span className="font-semibold">{c.label}</span>
            <span className="tabular-nums">
              <b>{r0(c.amount)}</b>
              {showLast && <span className="text-[13px] font-medium text-muted-ink"> · last month {r0(c.lastSameDay)}</span>}
            </span>
          </div>
          <div className="relative h-3.5 rounded-full bg-sand">
            <div className="h-full rounded-full" style={{ width: `${(c.amount / top) * 100}%`, background: c.color }} />
            {showLast && c.lastSameDay > 0 && (
              <span aria-hidden="true" className="absolute -top-1 -bottom-1 w-[3px] rounded bg-ink" style={{ left: `calc(${(c.lastSameDay / top) * 100}% - 1.5px)` }} />
            )}
          </div>
        </div>
      ))}
      {showLast && <p className="mt-1 text-[12.5px] font-medium text-muted-ink">The black tick is last month, by the same day.</p>}
    </section>
  );
}

// ---------- honesty ----------

function Footer({ f }: { f: Findings }) {
  const c = f.counts;
  const learning: string[] = [];
  if (!f.moved && c.lastMonth < MOVED_MIN_LAST_ENTRIES)
    learning.push(`What moved compares with last month once it has ${MOVED_MIN_LAST_ENTRIES} entries (it has ${c.lastMonth}).`);
  if (!f.overpaid && c.repeatItems === 0) learning.push("Price checks start once you've bought the same item a few times on scanned bills.");
  return (
    <footer className="flex flex-col gap-2 text-[13px] leading-snug font-medium text-muted-ink">
      {c.bills > 0 && (
        <p>
          From {c.bills} entr{c.bills === 1 ? "y" : "ies"} this month{c.scanned ? `, ${c.scanned} scanned` : ""}.
          {c.withoutItems ? ` ${c.withoutItems} ha${c.withoutItems === 1 ? "s" : "ve"} no item detail, so they count in totals only.` : ""}
        </p>
      )}
      {learning.length > 0 && (
        <div className="rounded-[14px] border-2 border-dashed border-line px-3.5 py-2.5">
          <b className="text-ink">Still learning.</b> {learning.join(" ")}
        </div>
      )}
    </footer>
  );
}
