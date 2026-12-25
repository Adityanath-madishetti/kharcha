"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { shortDay } from "@/lib/dates";
import { EntryRow } from "./entry-row";
import { inr } from "./ui";

type Row = {
  id: string;
  source: string;
  source_type: string | null;
  merchant: string | null;
  merchant_en: string | null;
  total: number;
  day: string;
  line_items: { description: string; description_en: string | null }[];
};

export function SpendingList({ rows, today }: { rows: Row[]; today: string }) {
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const hit = (r: Row) =>
      !needle ||
      [r.merchant, r.merchant_en, ...r.line_items.flatMap((i) => [i.description, i.description_en])]
        .some((s) => s?.toLowerCase().includes(needle));
    const map = new Map<string, Row[]>();
    for (const r of rows.filter(hit)) map.set(r.day, [...(map.get(r.day) ?? []), r]);
    return [...map.entries()];
  }, [rows, q]);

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

      {groups.length === 0 && <p className="text-center text-base text-muted-ink">Nothing matches “{q}”.</p>}

      {groups.map(([day, list]) => (
        <section key={day} aria-label={shortDay(day)} className="flex flex-col">
          <div className="flex items-baseline justify-between border-b-2 border-ink px-0.5 pb-1">
            <h2 className="text-base font-extrabold">{day === today ? `Today, ${shortDay(day)}` : shortDay(day)}</h2>
            <span className="text-[15px] font-bold text-muted-ink tabular-nums">
              {inr(list.reduce((s, r) => s + Number(r.total), 0))}
            </span>
          </div>
          <div className="rounded-b-[14px] bg-white px-1">
            {list.map((r) => (
              <EntryRow key={r.id} chip={false} e={{ ...r, itemCount: r.line_items.length }} />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
