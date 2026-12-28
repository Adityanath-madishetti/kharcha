import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CalendarCheck, ChevronRight, Mic, PenLine, ScanLine, Sparkles } from "lucide-react";
import { AccountMenu } from "@/components/kharcha/account-menu";
import { Band } from "@/components/kharcha/band";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { BudgetForm } from "@/components/kharcha/budget-form";
import { EntryRow } from "@/components/kharcha/entry-row";
import { GuestStrip } from "@/components/kharcha/guest-strip";
import { T } from "@/components/kharcha/lang";
import { Screen, inr } from "@/components/kharcha/ui";
import { effectiveDate, monthName, relativeDay } from "@/lib/dates";
import { loadHome } from "@/lib/khata";
import { loadOvercharge } from "@/lib/prices";
import { loadKnowledge } from "@/lib/knows";
import { capAlert, leftToSpend } from "@/lib/budget";
import type { KnowledgeSummary } from "@/lib/knowledge";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/login");
  const email = (auth.claims.email as string) ?? "";
  // Demo mode: a Supabase anonymous user exploring the sample data.
  const guest = auth.claims.is_anonymous === true;
  // Display only: user_metadata is user-editable, so it is never used for access.
  const meta = (auth.claims.user_metadata ?? {}) as { full_name?: string; name?: string };
  const name = (meta.full_name || meta.name || "").trim();
  const provider = (auth.claims.app_metadata as { provider?: string } | undefined)?.provider ?? "email";
  const initials = guest
    ? "G"
    : (name ? name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("") : email.slice(0, 2)).toUpperCase() || "ME";

  const [h, overcharge, k] = await Promise.all([loadHome(), loadOvercharge(), loadKnowledge()]);
  // What's left after payments still to come and goal set-asides (lib/budget).
  const { left, perDay } = leftToSpend({ budget: h.budget, spent: h.spent, daysLeft: h.month.daysLeft, committed: k.committed, setAside: k.setAside });
  const month = monthName(h.month.start);
  const daysText = `${h.month.daysLeft} day${h.month.daysLeft === 1 ? "" : "s"} left`;
  const menu = <AccountMenu email={email} name={name} provider={provider} initials={initials} guest={guest} />;

  const recent = h.recent.length > 0 && (
    <section aria-label="Recent" className="flex flex-col">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="text-[19px] font-extrabold text-plum"><T>Recent</T></h2>
        <Link href="/spending" className="text-sm font-bold">See all</Link>
      </div>
      {h.recent.map((r) => (
        <EntryRow
          key={r.id}
          e={{ ...r, itemCount: r.line_items?.[0]?.count ?? 0 }}
          when={relativeDay(effectiveDate(r.receipt_date, r.created_at), h.today)}
        />
      ))}
    </section>
  );

  // New account: no budget yet. Set one, then add the first kharcha.
  if (h.budget == null) {
    return (
      <Screen>
        <Band title="Kharcha" subtitle="Let's start your khata" right={menu} />
        <main className="flex flex-1 flex-col gap-[22px] px-5 pt-1.5 pb-5">
          <BudgetForm monthLabel={month} />
          <section aria-label="Step 2" className="flex flex-col gap-2.5">
            <span className="text-[13px] font-extrabold text-plum">Step 2</span>
            <h2 className="text-xl leading-tight font-extrabold"><T>Add your first kharcha</T></h2>
            <QuickAdd />
          </section>
          {recent || (
            <div className="flex items-center gap-3.5 rounded-2xl border-2 border-dashed border-line p-3.5">
              <svg width="52" height="64" viewBox="0 0 52 64" aria-hidden="true" className="flex-none">
                <rect x="3" y="3" width="46" height="58" rx="5" fill="#D9261C" />
                <rect x="3" y="3" width="46" height="10" rx="5" fill="#A8170F" />
                <line x1="0" y1="26" x2="52" y2="26" stroke="#FFC21A" strokeWidth="4" />
                <circle cx="26" cy="42" r="9" fill="#FFF6E9" />
              </svg>
              <p className="text-[15px] leading-snug text-muted-ink">
                Your khata is empty. Everything you add will show up here, day by day.
              </p>
            </div>
          )}
        </main>
        <BottomNav current="/" />
      </Screen>
    );
  }

  const over = (left ?? 0) < 0;
  // A spending cap passed or nearly used up comes before a price alert.
  const capNote = capAlert(k.rows.filter((r) => r.kind === "target"), new Map(h.byCategory.map((c) => [c.key as string, c.amount])));
  // Bar segments, in order, never more than the budget in total.
  const spentFlex = Math.min(h.spent, h.budget);
  const payFlex = Math.max(0, Math.min(k.committed, h.budget - spentFlex));
  const asideFlex = Math.max(0, Math.min(k.setAside, h.budget - spentFlex - payFlex));
  const leftFlex = Math.max(left ?? 0, 0);

  return (
    <Screen>
      <Band title="Kharcha" subtitle={`${month} khata · ${daysText}`} right={menu} as="section">
        <div className="flex flex-col gap-4 px-5 pt-4">
          <div className="flex flex-col">
            <span className="text-base font-medium text-blush">{over ? (h.spent > h.budget ? "Over budget by" : "Short by") : <T>Left to spend</T>}</span>
            <span className="text-[clamp(56px,20vw,84px)] leading-[0.95] font-extrabold text-white tabular-nums">
              {inr(Math.abs(left ?? 0))}
            </span>
            <span className="mt-1.5 text-base font-medium">
              {perDay != null ? (
                <><b className="text-marigold">{inr(perDay)} a day</b> until the {h.month.daysInMonth}{ordinal(h.month.daysInMonth)}</>
              ) : over && h.spent > h.budget ? (
                <>You&apos;ve spent {inr(h.spent)} of {inr(h.budget)}</>
              ) : over ? (
                <>after what&apos;s still to pay and set aside</>
              ) : (
                <>Nothing left for the rest of {month}</>
              )}
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            <div
              role="img"
              aria-label={`${month} budget of ${inr(h.budget)}: ${inr(h.spent)} spent${k.committed ? `, ${inr(k.committed)} still to pay` : ""}${k.setAside ? `, ${inr(k.setAside)} set aside` : ""}, ${inr(leftFlex)} left`}
              className="flex h-[22px] overflow-hidden rounded-full border-2 border-cream"
            >
              {spentFlex > 0 && <span className="bg-marigold" style={{ flex: spentFlex }} />}
              {payFlex > 0 && <span className="border-l-2 border-cream bg-blush" style={{ flex: payFlex }} />}
              {asideFlex > 0 && <span className="border-l-2 border-cream bg-mint" style={{ flex: asideFlex }} />}
              {leftFlex > 0 && <span className="border-l-2 border-cream bg-plum" style={{ flex: leftFlex }} />}
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm font-medium">
              <span className="flex items-center gap-2"><span className="size-3 rounded-full bg-marigold" />Spent {inr(h.spent)}</span>
              {k.committed > 0 && <span className="flex items-center gap-2"><span className="size-3 rounded-full bg-blush" />To pay {inr(k.committed)}</span>}
              {k.setAside > 0 && <span className="flex items-center gap-2"><span className="size-3 rounded-full bg-mint" />Set aside {inr(k.setAside)}</span>}
              <span className="flex items-center gap-2"><span className="size-3 rounded-full border-2 border-cream" />Budget {inr(h.budget)}</span>
            </div>
          </div>
        </div>
      </Band>

      <main className="flex flex-1 flex-col gap-[22px] px-5 pt-2.5 pb-5">
        {guest && <GuestStrip />}
        <section aria-label="Add an expense" className="flex flex-col gap-2.5 rounded-[20px] border-2 border-ink bg-white p-3.5 shadow-khata">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[19px] font-extrabold text-plum"><T>Add a kharcha</T></h2>
            <span className="text-[13px] font-medium text-muted-ink">Pick any way</span>
          </div>
          <Link href="/add" className="flex min-h-[82px] items-center gap-3.5 rounded-[14px] bg-plum px-3.5 py-3 text-white no-underline hover:bg-plum-deep hover:text-white">
            <span className="flex size-[52px] flex-none items-center justify-center rounded-[14px] bg-marigold text-plum-deep">
              <ScanLine className="size-7" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-xl leading-tight font-extrabold"><T>Scan it</T></span>
              <span className="text-[13px] leading-snug font-medium text-blush">Printed bill, handwritten slip or UPI screenshot</span>
            </span>
            <ChevronRight className="size-5 flex-none" strokeWidth={2.2} />
          </Link>
          <div className="grid grid-cols-3 gap-2">
            <Link href="/add?mode=say" className="flex flex-col items-start gap-2 rounded-[14px] border-2 border-ink bg-cream p-2.5 text-ink no-underline hover:text-ink">
              <span className="flex size-10 items-center justify-center rounded-xl bg-marigold-soft text-marigold-ink"><Mic className="size-[22px]" /></span>
              <span className="flex flex-col">
                <span className="text-[15px] leading-tight font-extrabold min-[360px]:text-[16px]"><T>Say it</T></span>
                <span className="text-[12.5px] leading-snug font-medium text-muted-ink">What you bought and paid</span>
              </span>
            </Link>
            <Link href="/add?mode=type" className="flex flex-col items-start gap-2 rounded-[14px] border-2 border-ink bg-cream p-2.5 text-ink no-underline hover:text-ink">
              <span className="flex size-10 items-center justify-center rounded-xl bg-mint text-mint-ink"><PenLine className="size-[22px]" /></span>
              <span className="flex flex-col">
                <span className="text-[15px] leading-tight font-extrabold min-[360px]:text-[16px]"><T>Type it</T></span>
                <span className="text-[12.5px] leading-snug font-medium text-muted-ink">Amount and a short note</span>
              </span>
            </Link>
            <Link href="/check" className="flex flex-col items-start gap-2 rounded-[14px] border-2 border-ink bg-cream p-2.5 text-ink no-underline hover:text-ink">
              <span className="flex size-10 items-center justify-center rounded-xl bg-cat-bills text-white"><CalendarCheck className="size-[22px]" /></span>
              <span className="flex flex-col">
                <span className="text-[15px] leading-tight font-extrabold min-[360px]:text-[16px]"><T>Monthly bill</T></span>
                <span className="text-[12.5px] leading-snug font-medium text-muted-ink">Milk, paper, water cans</span>
              </span>
            </Link>
          </div>
        </section>

        <ComingUp k={k} />

        {capNote && <CapAlert c={capNote} />}
        {overcharge && <PriceAlert o={overcharge} />}

        {h.byCategory.length > 0 && (
          <section aria-label="Spent by category" className="flex flex-col">
            <div className="mb-0.5 flex items-baseline justify-between">
              <h2 className="text-[19px] font-extrabold text-plum">Where {inr(h.spent)} went</h2>
              <Link href="/spending" className="text-sm font-bold">See all</Link>
            </div>
            {h.byCategory.slice(0, 6).map((c) => {
              const pct = h.spent > 0 ? Math.round((c.amount / h.spent) * 100) : 0;
              const width = (c.amount / h.byCategory[0].amount) * 100;
              return (
                <div key={c.key} className="flex flex-col gap-1.5 py-[7px]">
                  <div className="flex items-baseline justify-between text-base">
                    <span className="font-semibold">{c.label}</span>
                    <span className="tabular-nums">
                      <b>{inr(Math.round(c.amount))}</b> <span className="text-[13px] font-medium text-muted-ink">· {pct}%</span>
                    </span>
                  </div>
                  <div className="h-3.5 rounded-full bg-sand">
                    <div className="h-full rounded-full" style={{ width: `${width}%`, background: c.color }} />
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {recent || (
          <p className="rounded-2xl border-2 border-dashed border-line p-4 text-[15px] text-muted-ink">
            Nothing added in {month} yet. Scan a bill or type an amount to start.
          </p>
        )}
      </main>
      <BottomNav current="/" />
    </Screen>
  );
}

function QuickAdd() {
  const tile =
    "flex h-[100px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-ink bg-white text-[15px] font-extrabold text-ink no-underline hover:text-ink";
  return (
    <div className="grid grid-cols-3 gap-2.5">
      <Link href="/add" className={tile}>
        <span className="flex size-11 items-center justify-center rounded-xl bg-plum text-white"><ScanLine className="size-6" /></span>
        <span className="text-center leading-tight"><T>Snap a bill</T></span>
      </Link>
      <Link href="/add?mode=say" className={tile}>
        <span className="flex size-11 items-center justify-center rounded-xl bg-marigold text-plum-deep"><Mic className="size-6" /></span>
        <span className="text-center leading-tight"><T>Say it</T></span>
      </Link>
      <Link href="/add?mode=type" className={tile}>
        <span className="flex size-11 items-center justify-center rounded-xl bg-teal text-white"><PenLine className="size-6" /></span>
        <span className="text-center leading-tight"><T>Type it</T></span>
      </Link>
    </div>
  );
}

function ordinal(n: number) {
  if (n % 100 >= 11 && n % 100 <= 13) return "th";
  return ["th", "st", "nd", "rd"][n % 10] ?? "th";
}

// Price memory's note on home: the newest item in the last two weeks that cost
// clearly more than you usually pay. Absent when there's nothing to say.
function CapAlert({ c }: { c: NonNullable<ReturnType<typeof capAlert>> }) {
  return (
    <Link href="/knows" className="flex items-start gap-3 rounded-[14px] border-[1.5px] border-notice-edge bg-notice px-3.5 py-3 text-notice-ink no-underline hover:text-notice-ink">
      <AlertTriangle className="mt-0.5 size-[22px] flex-none text-danger" role="img" aria-label="Spending limit" />
      <p className="flex-1 text-[15px] leading-snug font-medium">
        {c.over ? (
          <>{c.label} is past your {inr(c.limit)} limit: <b className="text-danger">{inr(Math.round(c.spent))}</b> spent.</>
        ) : (
          <>{c.label}: <b>{inr(Math.round(c.spent))}</b> of your {inr(c.limit)} limit used, <b className="text-danger">{inr(Math.round(c.limit - c.spent))}</b> left.</>
        )}
      </p>
      <ChevronRight className="mt-0.5 size-5 flex-none" />
    </Link>
  );
}

function PriceAlert({ o }: { o: NonNullable<Awaited<ReturnType<typeof loadOvercharge>>> }) {
  const name = o.name.charAt(0).toUpperCase() + o.name.slice(1);
  const where = o.usualShop ? ` at ${o.usualShop}` : o.here ? " there" : "";
  return (
    <div className="flex items-start gap-3 rounded-[14px] border-[1.5px] border-notice-edge bg-notice px-3.5 py-3">
      <AlertTriangle className="mt-0.5 size-[22px] flex-none text-danger" role="img" aria-label="Price alert" />
      <p className="text-[15px] leading-snug font-medium text-notice-ink">
        {name} cost <b className="text-danger">{inr(o.paid)}{o.per}</b>
        {o.shop ? ` at ${o.shop}` : ""}. You usually pay {inr(o.usual)}
        {o.per}
        {where}.
      </p>
    </div>
  );
}

const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${iso}T00:00:00Z`));

// What the knowledge layer takes out of this month, or a nudge to tell it.
function ComingUp({ k }: { k: KnowledgeSummary & { rows: unknown[] } }) {
  const due = k.commitments.filter((c) => c.counts);
  const goals = k.goals.filter((g) => g.counts && g.perMonth);
  if (!k.rows.length) {
    return (
      <Link href="/knows" className="flex items-center gap-3 rounded-[16px] border-2 border-dashed border-plum/50 bg-white px-3.5 py-3 text-ink no-underline hover:border-plum hover:text-ink">
        <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-marigold-soft text-marigold-ink"><Sparkles className="size-5" /></span>
        <span className="flex-1 text-[15px] leading-snug font-medium">
          <b>Rent or an EMI coming up?</b> Tell Kharcha, and left to spend takes it out first.
        </span>
        <ChevronRight className="size-5 flex-none text-plum" />
      </Link>
    );
  }
  if (!due.length && !goals.length) return null;
  return (
    <section aria-label="Coming up this month" className="flex flex-col">
      <div className="mb-0.5 flex items-baseline justify-between">
        <h2 className="text-[19px] font-extrabold text-plum"><T>Still to come</T></h2>
        <Link href="/knows" className="text-sm font-bold">Manage</Link>
      </div>
      {due.slice(0, 4).map((c) => (
        <div key={c.id} className="flex items-baseline justify-between gap-3 border-b-2 border-dashed border-line py-2 text-base last:border-b-0">
          <span className="min-w-0">
            <span className="font-semibold">{c.label}</span>{" "}
            <span className={`text-[13px] font-semibold ${c.overdue ? "text-danger" : "text-muted-ink"}`}>
              {c.overdue && c.dueDate ? `· was due ${dayMonth(c.dueDate)}` : c.dueDate ? `· ${dayMonth(c.dueDate)}` : "· this month"}
            </span>
          </span>
          <b className="tabular-nums">{inr(c.amount)}</b>
        </div>
      ))}
      {goals.map((g) => (
        <div key={g.id} className="flex items-baseline justify-between gap-3 border-b-2 border-dashed border-line py-2 text-base last:border-b-0">
          <span className="min-w-0">
            <span className="font-semibold">{g.label}</span> <span className="text-[13px] font-semibold text-teal">· set aside</span>
          </span>
          <b className="tabular-nums">{inr(g.perMonth)}</b>
        </div>
      ))}
    </section>
  );
}
