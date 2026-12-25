"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Plus, X } from "lucide-react";
import { saveReceipt, updateReceipt } from "@/app/actions";
import { type DraftItem, type DraftReceipt, SOURCE_LABEL } from "@/lib/receipts";
import { inr, btn } from "./ui";

// Confirm and correct: the one screen every amount passes through before it
// is saved. Used for a scanned bill, a typed entry, and editing a saved bill.

type Row = { key: number; name: string; quantity: string; amount: string; unit_price?: number };

// Row keys only need to be unique on the page; a module counter is enough.
let keySeq = 0;

type Mode = { kind: "new"; source: "photo" | "manual" } | { kind: "edit"; id: string };

const toNum = (s: string) => {
  const n = Number(s.replace(/[,₹\s]/g, ""));
  return s.trim() !== "" && Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};
const toStr = (n: number | undefined | null) => (n == null ? "" : String(n));

const cell =
  "h-10 min-w-0 rounded-lg border-[1.5px] border-edge bg-white px-2 text-ink outline-none focus:border-ink";
const bigField =
  "h-[46px] w-full rounded-[10px] border-2 border-ink bg-white px-3 text-base font-semibold text-ink outline-none";

export function ReceiptForm({
  initial,
  mode,
  preview,
  footerNote = "Nothing is saved until you tap Save.",
}: {
  initial: DraftReceipt;
  mode: Mode;
  preview?: string | null;
  footerNote?: string;
}) {
  const router = useRouter();
  const row = (i?: DraftItem): Row => ({
    key: keySeq++,
    name: i?.name ?? "",
    quantity: i?.quantity ?? "",
    amount: toStr(i?.amount),
    unit_price: i?.unit_price,
  });

  const [merchant, setMerchant] = useState(initial.merchant ?? "");
  const [date, setDate] = useState(initial.date ?? "");
  const [total, setTotal] = useState(toStr(initial.total));
  const [rows, setRows] = useState<Row[]>(() => (initial.items ?? []).map((i) => row(i)));
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const itemSum = useMemo(
    () => Math.round(rows.reduce((s, r) => s + (toNum(r.amount) ?? 0), 0) * 100) / 100,
    [rows],
  );
  const totalNum = toNum(total);
  const counted = rows.filter((r) => toNum(r.amount) != null).length;
  const gap = totalNum != null && counted > 0 ? Math.round((totalNum - itemSum) * 100) / 100 : 0;

  const setRow = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function save() {
    setError(null);
    if (totalNum == null || totalNum <= 0) {
      setError("Add the total amount before saving.");
      return;
    }
    const draft: DraftReceipt = {
      source_type: initial.source_type,
      merchant: merchant.trim() || undefined,
      date: date || undefined,
      total: totalNum,
      items: rows
        .filter((r) => r.name.trim())
        .map((r) => ({
          name: r.name.trim(),
          quantity: r.quantity.trim() || undefined,
          amount: toNum(r.amount) ?? undefined,
          unit_price: r.unit_price,
        })),
    };
    startSaving(async () => {
      const res = mode.kind === "new" ? await saveReceipt(draft, mode.source) : await updateReceipt(mode.id, draft);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(mode.kind === "new" ? "/" : `/bills/${res.id}`);
      router.refresh();
    });
  }

  const scanned = mode.kind === "new" && mode.source === "photo";

  return (
    <>
      <div className="flex flex-1 flex-col gap-4 px-5 pt-1.5">
        {scanned && (
          <div className="flex items-center gap-3.5 rounded-[14px] border-2 border-ink bg-white p-2.5">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="The bill you scanned" className="h-[72px] w-14 flex-none rounded object-cover" />
            ) : (
              <span className="h-[72px] w-14 flex-none rounded bg-sand" aria-hidden="true" />
            )}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-base font-bold">{SOURCE_LABEL[initial.source_type ?? ""] ?? "Bill"}</span>
              <span className="text-sm text-muted-ink">
                {(initial.items?.length ?? 0) > 0
                  ? `${initial.items!.length} item${initial.items!.length === 1 ? "" : "s"} read`
                  : "Total only, no items"}
              </span>
            </div>
            {preview && (
              <a href={preview} target="_blank" rel="noreferrer" className="px-1 py-2.5 text-[15px] font-bold">
                View photo
              </a>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 flex flex-col gap-1">
            <label htmlFor="f-shop" className="text-[13px] font-bold text-muted-ink">
              Shop or what it was for
            </label>
            <input
              id="f-shop"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="Venkateswara Kirana, Auto, Rent…"
              className={bigField}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="f-date" className="text-[13px] font-bold text-muted-ink">Date</label>
            <input id="f-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={bigField} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="f-total" className="text-[13px] font-bold text-muted-ink">Total (₹)</label>
            <input
              id="f-total"
              inputMode="decimal"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="0"
              aria-invalid={error != null && totalNum == null}
              className={`${bigField} tabular-nums`}
            />
          </div>
        </div>

        <section aria-label="Items" className="flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[19px] font-extrabold text-plum">Items</h2>
            {rows.length === 0 && <span className="text-sm text-muted-ink">Optional</span>}
          </div>
          {rows.length > 0 && (
            <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_58px_76px_44px] gap-1.5 text-xs font-bold text-muted-ink">
              <span>Item</span>
              <span>Qty</span>
              <span className="text-right">Amount</span>
              <span />
            </div>
          )}
          <div className="flex flex-col">
            {rows.map((r, idx) => (
              <div
                key={r.key}
                className="grid grid-cols-[minmax(0,1fr)_58px_76px_44px] items-center gap-1.5 border-b-[1.5px] border-dashed border-line py-1.5 last:border-b-0"
              >
                <input
                  aria-label={`Item ${idx + 1} name`}
                  value={r.name}
                  onChange={(e) => setRow(r.key, { name: e.target.value })}
                  className={`${cell} text-[15px] font-semibold`}
                />
                <input
                  aria-label={`Item ${idx + 1} quantity`}
                  value={r.quantity}
                  onChange={(e) => setRow(r.key, { quantity: e.target.value })}
                  className={`${cell} px-1.5 text-sm`}
                />
                <input
                  aria-label={`Item ${idx + 1} amount in rupees`}
                  inputMode="decimal"
                  value={r.amount}
                  onChange={(e) => setRow(r.key, { amount: e.target.value })}
                  className={`${cell} px-1.5 text-right text-[15px] font-bold tabular-nums`}
                />
                <button
                  type="button"
                  aria-label={`Remove item ${idx + 1}`}
                  onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                  className="flex size-11 items-center justify-center rounded-full text-danger hover:bg-danger/5"
                >
                  <X className="size-5" strokeWidth={2.4} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setRows((rs) => [...rs, row()])}
            className="mt-1.5 flex h-[46px] items-center justify-center gap-2 rounded-xl border-2 border-dashed border-plum text-base font-extrabold text-plum hover:bg-blush/30"
          >
            <Plus className="size-5" strokeWidth={2.4} />
            Add item
          </button>
        </section>

        {gap !== 0 && Math.abs(gap) >= 0.5 && (
          <div role="status" className="flex flex-col gap-2.5 rounded-[14px] border-[1.5px] border-notice-edge bg-notice px-3.5 py-3">
            <div className="flex items-start gap-2.5 text-notice-ink">
              <AlertTriangle className="mt-0.5 size-5 flex-none text-danger" />
              <p className="text-[15px] leading-snug font-medium">
                {gap > 0 ? (
                  <>
                    Items add up to <b>{inr(itemSum)}</b>, but the bill says <b>{inr(totalNum)}</b>.{" "}
                    {scanned
                      ? <>{inr(gap)} isn&apos;t matched to an item. It may be tax, or a line that wasn&apos;t read.</>
                      : <>Add the rest as its own item, or change the total.</>}
                  </>
                ) : (
                  <>
                    Items add up to <b>{inr(itemSum)}</b>, more than the bill total of <b>{inr(totalNum)}</b>.
                    It may be a discount, or a misread amount.
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pl-[30px]">
              {gap > 0 && (
                <button
                  type="button"
                  onClick={() => setRows((rs) => [...rs, { ...row(), name: "Other", amount: String(gap) }])}
                  className="min-h-10 rounded-[10px] border-[1.5px] border-notice-ink bg-white px-3 text-sm font-bold text-notice-ink"
                >
                  Add {inr(gap)} as “Other”
                </button>
              )}
              <button
                type="button"
                onClick={() => setTotal(String(itemSum))}
                className="min-h-10 px-3 text-sm font-bold text-notice-ink underline"
              >
                Change total
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 mt-[18px] flex flex-none flex-col gap-2 border-t-2 border-sand bg-white px-5 pt-3.5 pb-[max(20px,env(safe-area-inset-bottom))]">
        {error && (
          <p role="alert" className="text-center text-[15px] font-semibold text-danger">
            {error}
          </p>
        )}
        <button type="button" onClick={save} disabled={saving} className={btn.primary}>
          <Check className="size-[22px]" strokeWidth={2.6} />
          {saving ? "Saving…" : mode.kind === "edit" ? "Save changes" : "Save to khata"}
        </button>
        <p className="text-center text-[13px] text-muted-ink">{footerNote}</p>
      </div>
    </>
  );
}
