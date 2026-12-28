"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { shortDay } from "@/lib/dates";
import { categoryLabel, CATEGORIES, spendByCategory } from "@/lib/categories";
import { EntryRow } from "./entry-row";
import { inr } from "./ui";
import { isRomanSearch, scriptsIn } from "@/lib/scripts";

type Row = {
  id: string;
  source: string;
  source_type: string | null;
  category: string | null;
  merchant: string | null;
  merchant_en: string | null;
  total: number;
  day: string;
  line_items: { description: string; description_en: string | null; category: string | null; amount: number | null }[];
};

export function SpendingList({ rows, today, initialQuery = "" }: { rows: Row[]; today: string; initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const [cat, setCat] = useState<string | null>(null);
  // "tamata" typed against Telugu slips: Sarvam Transliterate gives టమాటా,
  // which the search matches too. Only when the bills use another script.
  const langs = useMemo(() => scriptsIn(rows.flatMap((r) => [r.merchant, ...r.line_items.map((i) => i.description)])), [rows]);
  const [variants, setVariants] = useState<{ q: string; list: string[] }>({ q: "", list: [] });
  const cache = useRef(new Map<string, string[]>());
  useEffect(() => {
    const word = q.trim().toLowerCase();
    if (!langs.length || !isRomanSearch(word)) return;
    const known = cache.current.get(word);
    if (known) {
      const t = setTimeout(() => setVariants({ q: word, list: known }), 0);
      return () => clearTimeout(t);
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/transliterate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: word, langs }), signal: ctrl.signal });
        const list: string[] = res.ok ? ((await res.json()).variants ?? []) : [];
        cache.current.set(word, list);
        setVariants({ q: word, list });
      } catch {}
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, langs]);
  const also = useMemo(() => (variants.q === q.trim().toLowerCase() ? variants.list : []), [variants, q]);
  // Only offer the categories this person actually has.
  const present = useMemo(() => {
    const keys = new Set(rows.flatMap((r) => spendByCategory([r]).map((c) => c.key as string)));
    return CATEGORIES.filter((c) => keys.has(c.key));
  }, [rows]);

  const groups = useMemo(() => {
    const needles = [q.trim().toLowerCase(), ...also].filter(Boolean);
    // With a category chip on, each bill counts only its share in that category
    // (the same split home's bars use), so a Health filter shows ₹275, not ₹1,848.
    const share = (r: Row) => (cat ? (spendByCategory([r]).find((c) => c.key === cat)?.amount ?? 0) : Number(r.total));
    const hit = (r: Row) =>
      share(r) > 0 &&
      (!needles.length ||
      [r.merchant, r.merchant_en, ...r.line_items.flatMap((i) => [i.description, i.description_en])]
        .some((s) => needles.some((n) => s?.toLowerCase().includes(n))));
    const map = new Map<string, (Row & { shown: number })[]>();
    for (const r of rows.filter(hit)) map.set(r.day, [...(map.get(r.day) ?? []), { ...r, shown: share(r) }]);
    return [...map.entries()];
  }, [rows, q, cat, also]);

  if (rows.length === 0) {
    return (
      <main className="flex flex-1 flex-col items-center gap-3 px-6 pt-10 text-center">
        <p className="text-lg font-semibold">Your khata is empty.</p>
        <Link href="/add" className="text-base font-bold">Add your first kharcha</Link>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-4 px-5 pt-1.5 pb-6">
      <div className="flex h-[50px] items-center gap-2 rounded-full border-2 border-ink bg-white px-3.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-teal">
        <Search className="size-5 text-muted-ink" aria-hidden="true" />
        <label htmlFor="q" className="sr-only">Search spending</label>
        <input
          id="q"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search shop or item"
          className="min-w-0 flex-1 border-0 bg-transparent text-base text-ink outline-none placeholder:text-pale"
        />
      </div>

      {also.length > 0 && (
        <p className="-mt-2 px-1 text-[14px] text-muted-ink" aria-live="polite">
          Also finding {also.map((v, i) => <span key={v}>{i ? ", " : ""}<b className="font-semibold text-ink">{v}</b></span>)}
        </p>
      )}

      {present.length > 1 && (
        <div role="group" aria-label="Filter by category" className="-mr-5 flex gap-2 overflow-x-auto pr-5 pb-0.5">
          {[{ key: null, label: "All" }, ...present].map((c) => {
            const on = cat === c.key;
            return (
              <button
                key={c.key ?? "all"}
                type="button"
                aria-pressed={on}
                onClick={() => setCat(c.key)}
                className={`min-h-10 flex-none rounded-full border-2 px-3.5 text-sm font-bold ${
                  on ? "border-plum bg-plum text-white" : "border-edge bg-white text-ink"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}

      {groups.length === 0 && (
        <p className="text-center text-base text-muted-ink">
          {q ? <>Nothing matches “{q}”{cat ? ` in ${categoryLabel(cat)}` : ""}.</> : <>Nothing in {categoryLabel(cat)} yet.</>}
        </p>
      )}

      {groups.map(([day, list]) => (
        <section key={day} aria-label={shortDay(day)} className="flex flex-col">
          <div className="flex items-baseline justify-between border-b-2 border-ink px-0.5 pb-1">
            <h2 className="text-base font-extrabold">{day === today ? `Today, ${shortDay(day)}` : shortDay(day)}</h2>
            <span className="text-[15px] font-bold text-muted-ink tabular-nums">
              {inr(list.reduce((s, r) => s + r.shown, 0))}
            </span>
          </div>
          <div className="rounded-b-[14px] bg-white px-1">
            {list.map((r) => (
              <EntryRow
                key={r.id}
                chip={false}
                e={{ ...r, itemCount: r.line_items.length }}
                amount={r.shown}
                note={r.shown !== Number(r.total) ? `of ${inr(r.total)}` : undefined}
              />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
