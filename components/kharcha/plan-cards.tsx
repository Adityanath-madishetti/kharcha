"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink, Globe, Receipt, Scale, Scissors, Tag } from "lucide-react";
import type { PlanCard } from "@/lib/plan-cards";
import type { Change } from "@/lib/rehearse";
import { safeAppHref } from "@/lib/plan-pages";
import { inr } from "./ui";

// One card per tool result under the assistant's reply. Every figure on a card
// comes from the tool (lib/ledger.ts, lib/rehearse.ts, the web pages), never
// from the model's sentence.

const shell = "flex flex-col gap-2 rounded-[16px] border-[1.5px] border-line bg-white p-3";
const head = "flex items-center gap-2 text-[14px] font-extrabold text-ink";
const r0 = (n: number) => (Math.round(n) < 0 ? `−${inr(-Math.round(n))}` : inr(Math.round(n)));
const day = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
// The web card: one row per page (a .pdf and a .txt of the same judgment are one), and a
// readable title even when the page gave none.
function pages(sources: { url: string; title: string; snippet: string; date: string | null }[]) {
  const seen = new Set<string>();
  return sources.filter((s) => {
    const k = s.url.replace(/[?#].*$/, "").replace(/\.(pdf|txt|html?)$/i, "").replace(/\/$/, "");
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).map((s) => ({ ...s, title: /^https?:\/\//.test(s.title) || !s.title.trim() ? (s.snippet.replace(/^[#\s]+/, "").slice(0, 90) || host(s.url)) : s.title }));
}
const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export function PlanCardView({ card, onChange }: { card: PlanCard; onChange: (c: Change) => void }) {
  if (card.kind === "bills") {
    const href = safeAppHref(card.search ? `/spending?q=${encodeURIComponent(card.search)}` : "/spending");
    return (
      <section className={shell} aria-label={`Bills: ${card.title}`}>
        <p className={head}>
          <Receipt className="size-4 text-plum" aria-hidden="true" />
          <span className="flex-1">{card.count} bill{card.count === 1 ? "" : "s"} · {card.title}</span>
          <span className="tabular-nums">{r0(card.total)}</span>
        </p>
        {card.itemsOnly && <p className="text-[12px] text-muted-ink">Total of the matching items only.</p>}
        <ul className="flex flex-col divide-y divide-dashed divide-line">
          {card.bills.map((b) => (
            <li key={b.id}>
              <Link href={`/bills/${b.id}`} className="flex items-baseline gap-2 py-1.5 text-[14px] text-ink no-underline hover:text-plum">
                <span className="w-14 flex-none text-muted-ink tabular-nums">{day(b.date)}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{b.shop ?? "Bill"}{b.items && <span className="font-normal text-muted-ink"> · {b.items}</span>}</span>
                <span className="font-bold tabular-nums">{r0(b.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
        {card.more > 0 && href && (
          <Link href={href} className="text-[14px] font-bold text-plum">See all {card.count} in All spending</Link>
        )}
      </section>
    );
  }

  if (card.kind === "summary") {
    const max = Math.max(...card.groups.map((g) => g.amount), 1);
    return (
      <section className={shell} aria-label={`Spending by ${card.by}`}>
        <p className={head}>
          <Scale className="size-4 text-plum" aria-hidden="true" />
          <span className="flex-1">By {card.by}{card.from && card.to ? ` · ${day(card.from)} to ${day(card.to)}` : ""}</span>
          <span className="tabular-nums">{r0(card.total)}</span>
        </p>
        <ul className="flex flex-col gap-1.5">
          {card.groups.map((g) => (
            <li key={g.name} className="flex flex-col gap-0.5">
              <span className="flex justify-between gap-2 text-[14px]">
                <span className="truncate font-semibold">{card.by === "month" ? monthLabel(g.name) : g.name}</span>
                <span className="font-bold tabular-nums">{r0(g.amount)}</span>
              </span>
              <span className="h-1.5 rounded-full bg-sand" aria-hidden="true">
                <span className="block h-full rounded-full bg-plum" style={{ width: `${Math.max(3, (g.amount / max) * 100)}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (card.kind === "prices") {
    return (
      <section className={shell} aria-label={`Prices you paid for ${card.item}`}>
        <p className={head}><Tag className="size-4 text-plum" aria-hidden="true" /> What you paid for {card.item}</p>
        {card.shops.length > 0 && (
          <ul className="flex flex-col gap-1">
            {card.shops.map((s, i) => (
              <li key={`${s.shop}${s.unit}`} className={`flex justify-between gap-2 rounded-[10px] px-2.5 py-1.5 text-[14px] ${i === 0 && card.shops.length > 1 ? "bg-mint/60 font-bold text-mint-ink" : "bg-cream"}`}>
                <span className="truncate">{s.shop}{i === 0 && card.shops.length > 1 ? " · cheapest" : ""}</span>
                <span className="tabular-nums">{r0(s.usual_price_per_unit)}/{s.unit} · {s.times}×</span>
              </li>
            ))}
          </ul>
        )}
        <ul className="flex flex-col divide-y divide-dashed divide-line">
          {card.purchases.map((p, i) => (
            <li key={i}>
              <Link href={`/bills/${p.bill_id}`} className="flex items-baseline gap-2 py-1 text-[13px] text-ink no-underline hover:text-plum">
                <span className="w-14 flex-none text-muted-ink tabular-nums">{day(p.date)}</span>
                <span className="min-w-0 flex-1 truncate">{p.shop ?? "Shop"}{p.quantity ? ` · ${p.quantity}` : ""}</span>
                <span className="font-bold tabular-nums">{r0(p.paid)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (card.kind === "check") {
    const warns = card.findings.filter((f) => f.warn).length;
    return (
      <section className={`${shell} ${warns ? "border-marigold" : ""}`} aria-label="Bill check">
        <Link href={`/bills/${card.bill.id}`} className={`${head} no-underline hover:text-plum`}>
          <Receipt className="size-4 text-plum" aria-hidden="true" />
          <span className="flex-1">{card.bill.shop ?? "Bill"} · {day(card.bill.date)}</span>
          <span className="tabular-nums">{r0(card.bill.total)}</span>
        </Link>
        <ul className="flex flex-col gap-1.5">
          {card.findings.map((f, i) => (
            <li key={i} className="flex items-start gap-2 text-[14px] leading-snug">
              {f.warn ? <AlertTriangle className="mt-0.5 size-4 flex-none text-[#B26A00]" aria-hidden="true" /> : <CheckCircle2 className="mt-0.5 size-4 flex-none text-mint-ink" aria-hidden="true" />}
              <span>{f.text}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (card.kind === "web") {
    return (
      <section className={shell} aria-label="Pages Sarvam read">
        <p className={head}><Globe className="size-4 text-plum" aria-hidden="true" /> <span className="flex-1">From the web</span><span className="text-[12px] font-semibold text-muted-ink">{card.seconds} s</span></p>
        <ul className="flex flex-col gap-2">
          {pages(card.sources).map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="flex flex-col gap-0.5 rounded-[10px] bg-cream px-2.5 py-2 text-ink no-underline hover:bg-blush/50">
                <span className="flex items-center gap-1.5 text-[12px] font-bold text-muted-ink">{host(s.url)}{s.date ? ` · ${day(s.date)}` : ""}<ExternalLink className="size-3" aria-hidden="true" /></span>
                <span className="line-clamp-2 text-[14px] font-semibold leading-snug">{s.title}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (card.kind === "cuts") {
    return (
      <section className={shell} aria-label="Easiest to cut">
        <p className={head}><Scissors className="size-4 text-plum" aria-hidden="true" /> Easiest to cut in {card.month ?? "the month"}, by Sarvam Prism</p>
        <ul className="flex flex-col divide-y divide-dashed divide-line">
          {card.items.map((c) => (
            <li key={c.habit} className="flex items-center gap-2 py-1.5 text-[14px]">
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{c.label}</span>
                <span className="block text-[12px] text-muted-ink">{r0(c.amount)} in {card.month ?? "the month"} · {Math.round(c.want * 100)}% likely a want</span>
              </span>
              <button type="button" onClick={() => onChange({ type: "habit", habit: c.habit, perWeek: 0 })} className="rounded-full border-[1.5px] border-plum px-2.5 py-1 text-[13px] font-bold text-plum hover:bg-blush">
                Try without it
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  // compare
  const best = Math.max(...card.rows.map((r) => r.left ?? -Infinity));
  return (
    <section className={shell} aria-label="Options side by side">
      <p className={head}><Scale className="size-4 text-plum" aria-hidden="true" /> {card.month}, side by side</p>
      <table className="w-full text-[14px]">
        <thead>
          <tr className="text-left text-[12px] text-muted-ink">
            <th className="pb-1 font-semibold">Option</th>
            <th className="pb-1 pl-2 text-right font-semibold">Spend</th>
            <th className="pb-1 pl-2 text-right font-semibold">Left at end</th>
          </tr>
        </thead>
        <tbody>
          {card.rows.map((r, i) => (
            <tr key={r.name} className={`border-t border-dashed border-line ${r.left === best && i > 0 ? "font-bold text-mint-ink" : ""}`}>
              <td className="py-1.5 pr-2">{r.name}{r.runOut && <span className="block text-[12px] font-semibold text-danger">Runs out {day(r.runOut)}</span>}</td>
              <td className="py-1.5 pl-2 text-right tabular-nums">{r0(r.planned)}</td>
              <td className={`py-1.5 pl-2 text-right tabular-nums ${r.left != null && r.left < 0 ? "text-danger" : ""}`}>{r.left == null ? "–" : r0(r.left)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[12px] text-muted-ink">Not added to your plan. Ask to add the one you like.</p>
    </section>
  );
}

function monthLabel(ym: string) {
  return /^\d{4}-\d{2}$/.test(ym) ? new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`)) : ym;
}
