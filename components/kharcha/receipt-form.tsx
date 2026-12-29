"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Mic, Plus, X } from "lucide-react";
import { saveReceipt, updateReceipt } from "@/app/actions";
import { type DraftItem, type DraftReceipt, SOURCE_LABEL, shownTotal } from "@/lib/receipts";
import { CATEGORIES, isCategory } from "@/lib/categories";
import { needsTranslation } from "@/lib/translate-text";
import type { PriceFlag } from "@/lib/pricing";
import { inr, btn } from "./ui";
import { T } from "./lang";

// Confirm and correct: the one screen every amount passes through before it
// is saved. Used for a scanned bill, a typed entry, and editing a saved bill.

type Row = {
  key: number;
  name: string; // as written on the bill
  name_en: string; // English, from Sarvam Translate or typed by the user
  category: string;
  quantity: string;
  amount: string;
  unit_price?: number;
};

// Row keys only need to be unique on the page; a module counter is enough.
let keySeq = 0;

// heard: for a spoken entry, what Sarvam Dictate heard, shown above the form.
// dropped: amounts Dictate wrote that weren't in what was heard, so left blank.
type Mode = { kind: "new"; source: "photo" | "manual" | "voice"; heard?: string; dropped?: number } | { kind: "edit"; id: string };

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
    name_en: i?.name_en ?? "",
    category: isCategory(i?.category) ? i.category : "",
    quantity: i?.quantity ?? "",
    amount: toStr(i?.amount),
    unit_price: i?.unit_price,
  });

  const [merchant, setMerchant] = useState(initial.merchant ?? "");
  const [merchantEn, setMerchantEn] = useState(initial.merchant_en ?? "");
  const [category, setCategory] = useState(isCategory(initial.category) ? initial.category : "");
  const [showEn, setShowEn] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [date, setDate] = useState(initial.date ?? "");
  const [total, setTotal] = useState(toStr(initial.total));
  const [rows, setRows] = useState<Row[]>(() => (initial.items ?? []).map((i) => row(i)));
  const [error, setError] = useState<string | null>(null);
  // Typed entries and edits: the items-vs-total check waits until Save.
  const [gapAsked, setGapAsked] = useState(false);
  const gapRef = useRef<HTMLDivElement>(null);
  // Price memory: a flag per row, kept with the row's contents when it was
  // checked, so a flag never shows against an amount it wasn't computed for.
  const [flags, setFlags] = useState<Map<number, { sig: string; flag: PriceFlag }>>(() => new Map());
  const [saving, startSaving] = useTransition();

  const itemSum = useMemo(
    () => Math.round(rows.reduce((s, r) => s + (toNum(r.amount) ?? 0), 0) * 100) / 100,
    [rows],
  );
  // A typed or spoken entry with no total: the total adds up the items until
  // the person types one. Clearing the box hands it back to the items.
  const follows = mode.kind === "new" && mode.source !== "photo" && initial.total == null;
  const totalText = shownTotal(total, follows, itemSum);
  const totalAuto = totalText !== total;
  const totalNum = toNum(totalText);
  const counted = rows.filter((r) => toNum(r.amount) != null).length;
  const gap = totalNum != null && counted > 0 ? Math.round((totalNum - itemSum) * 100) / 100 : 0;
  const hasGap = Math.abs(gap) >= 0.5;
  const scanned = mode.kind === "new" && mode.source === "photo";
  // A scanned bill shows the gap at once: it is how a misread line is caught.
  // A typed entry shows it only after Save, so it doesn't nag mid-entry.
  const showGap = hasGap && (scanned || gapAsked);

  const flagSig = (r: Row) => JSON.stringify([merchant.trim(), r.name.trim(), r.quantity.trim(), toNum(r.amount)]);
  const flagOf = (r: Row) => {
    const f = flags.get(r.key);
    return f && f.sig === flagSig(r) ? f.flag : null;
  };

  const applyPrices = useEffectEvent(
    (items: Row[], sentMerchant: string, body: { flags?: (PriceFlag | null)[]; english?: { names?: string[]; merchant?: string } }) => {
      // Keep any English the server fetched, unless the name changed meanwhile.
      const en = new Map(items.map((r, i) => [r.key, { name: r.name, en: body.english?.names?.[i] ?? "" }]));
      setRows((rs) => rs.map((r) => {
        const e = en.get(r.key);
        return e?.en && r.name === e.name && !r.name_en ? { ...r, name_en: e.en } : r;
      }));
      if (body.english?.merchant && merchant === sentMerchant && !merchantEn) setMerchantEn(body.english.merchant);
      const next = new Map<number, { sig: string; flag: PriceFlag }>();
      items.forEach((r, i) => {
        const f = body.flags?.[i];
        if (f) next.set(r.key, { sig: JSON.stringify([sentMerchant.trim(), r.name.trim(), r.quantity.trim(), toNum(r.amount)]), flag: f });
      });
      setFlags(next);
    },
  );
  // Ask the server how each item's price compares with what this person
  // usually pays. Runs a moment after typing stops; reads only.
  const checkPrices = useEffectEvent(async (signal: AbortSignal) => {
    const items = rows.filter((r) => (r.name.trim() || r.name_en.trim()) && toNum(r.amount) != null);
    if (!items.length) return setFlags(new Map());
    const sentMerchant = merchant;
    try {
      const res = await fetch("/api/prices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal,
        body: JSON.stringify({
          merchant: merchant.trim(),
          merchant_en: merchantEn.trim(),
          exclude: mode.kind === "edit" ? mode.id : undefined,
          items: items.map((r) => ({
            name: r.name.trim(),
            name_en: r.name_en.trim(),
            quantity: r.quantity.trim(),
            amount: toNum(r.amount),
          })),
        }),
      });
      if (!res.ok) return; // a price check is a nicety: never block or nag over it
      const body = await res.json();
      applyPrices(items, sentMerchant, body);
    } catch {
      // aborted by newer typing, or offline: say nothing
    }
  });
  const priceInputs = JSON.stringify([merchant, merchantEn, rows.map((r) => [r.key, r.name, r.name_en, r.quantity, r.amount])]);
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => checkPrices(ctrl.signal), 900);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [priceInputs]);

  const setRow = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  // Fetch English for every name that is in another script and has none yet.
  // Returns the filled values so save() can use them without waiting a render.
  async function fillEnglish(): Promise<{ merchantEn: string; rows: Row[] } | null> {
    const want = [
      ...(needsTranslation(merchant) && !merchantEn.trim() ? [{ k: "m" as const, t: merchant }] : []),
      ...rows.filter((r) => needsTranslation(r.name) && !r.name_en.trim()).map((r) => ({ k: r.key, t: r.name })),
    ];
    if (!want.length) return { merchantEn, rows };
    setTranslating(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texts: want.map((w) => w.t) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(body.english)) throw new Error(body.error ?? "Couldn't translate right now.");
      const map = new Map(want.map((w, i) => [w.k, String(body.english[i] ?? "")]));
      const nextMerchant = map.get("m") ?? merchantEn;
      const nextRows = rows.map((r) => (map.has(r.key) ? { ...r, name_en: map.get(r.key)! } : r));
      setMerchantEn(nextMerchant);
      setRows(nextRows);
      return { merchantEn: nextMerchant, rows: nextRows };
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Couldn't translate right now.");
      return null;
    } finally {
      setTranslating(false);
    }
  }

  async function toggleEnglish() {
    setNote(null);
    if (showEn) return setShowEn(false);
    setShowEn(true);
    await fillEnglish();
  }

  // Shown in English mode: the English name, or the name itself when it is
  // already in English (no translation needed).
  const enOf = (name: string, en: string) => en || (needsTranslation(name) ? "" : name);

  function save(force = false) {
    setError(null);
    if (totalNum == null || totalNum <= 0) {
      setError(totalText.trim() ? "Enter the total as a number, like 780." : "Add the total amount before saving.");
      document.getElementById("f-total")?.focus();
      return;
    }
    if (hasGap && !scanned && !force) {
      setGapAsked(true);
      requestAnimationFrame(() => {
        gapRef.current?.scrollIntoView({ block: "center" });
        gapRef.current?.focus({ preventScroll: true });
      });
      return;
    }
    startSaving(async () => {
      // Make sure every saved name has its English beside it. If translation
      // fails, save anyway: the English can be filled in later.
      const filled = (await fillEnglish()) ?? { merchantEn, rows };
      const draft: DraftReceipt = {
        source_type: initial.source_type,
        merchant: merchant.trim() || undefined,
        merchant_en: enOf(merchant.trim(), filled.merchantEn.trim()) || undefined,
        category: category || undefined,
        date: date || undefined,
        total: totalNum,
        items: filled.rows
          .filter((r) => r.name.trim() || r.name_en.trim())
          .map((r) => ({
            name: r.name.trim() || r.name_en.trim(),
            name_en: enOf(r.name.trim(), r.name_en.trim()) || undefined,
            category: r.category || undefined,
            quantity: r.quantity.trim() || undefined,
            amount: toNum(r.amount) ?? undefined,
            unit_price: r.unit_price,
          })),
      };
      const res = mode.kind === "new" ? await saveReceipt(draft, mode.source) : await updateReceipt(mode.id, draft);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(mode.kind === "new" ? "/" : `/bills/${res.id}`);
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex flex-1 flex-col gap-4 px-5 pt-1.5">
        {mode.kind === "new" && mode.source === "voice" && (
          <figure className="flex items-start gap-3 rounded-[14px] border-2 border-ink bg-white p-3">
            <span className="flex size-10 flex-none items-center justify-center rounded-[12px] bg-marigold text-plum-deep" aria-hidden="true">
              <Mic className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <figcaption className="text-[13px] font-bold text-muted-ink">You said</figcaption>
              <blockquote className="text-[16px] leading-snug font-semibold [overflow-wrap:anywhere] text-ink">“{mode.heard}”</blockquote>
              <span className={`text-sm ${mode.dropped ? "font-semibold text-notice-ink" : "text-muted-ink"}`}>
                {mode.dropped
                  ? `Didn't catch ${mode.dropped === 1 ? "one price" : "some prices"} clearly, so ${mode.dropped === 1 ? "it's" : "they're"} left blank. Add ${mode.dropped === 1 ? "it" : "them"} below.`
                  : (initial.items?.length ?? 0) > 0
                    ? `${initial.items!.length} item${initial.items!.length === 1 ? "" : "s"} heard. Check the amounts before saving.`
                    : "Check the amount before saving."}
              </span>
            </div>
          </figure>
        )}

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
              {showEn ? "Shop or what it was for (English)" : "Shop or what it was for"}
            </label>
            <input
              id="f-shop"
              value={showEn ? enOf(merchant, merchantEn) : merchant}
              onChange={(e) => {
                if (showEn) return setMerchantEn(e.target.value);
                setMerchant(e.target.value);
                setMerchantEn(""); // the old English no longer matches
              }}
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
              value={totalText}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="0"
              aria-invalid={error != null && totalNum == null}
              aria-describedby={totalAuto ? "f-total-note" : undefined}
              className={`${bigField} tabular-nums`}
            />
            {totalAuto && (
              <p id="f-total-note" className="text-[13px] text-muted-ink">Adds up the items</p>
            )}
          </div>
        </div>

        {rows.length === 0 && (
          <div className="flex flex-col gap-1">
            <label htmlFor="f-cat" className="text-[13px] font-bold text-muted-ink">Category of this spend</label>
            <select
              id="f-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`${bigField} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2220%22 height=%2220%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%235a464c%22 stroke-width=%222%22><path d=%22M6 9l6 6 6-6%22/></svg>')] bg-[length:20px] bg-[right_12px_center] bg-no-repeat pr-10`}
            >
              <option value="">Pick one</option>
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
            <p className="text-[13px] text-muted-ink">Add items to give each its own.</p>
          </div>
        )}

        <section aria-label="Items" className="flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[19px] font-extrabold text-plum"><T>Items</T></h2>
            {rows.length === 0 ? (
              <span className="text-sm text-muted-ink">Optional</span>
            ) : (
              <div className="flex items-center gap-2">
                <span id="eng-label" className="text-sm font-semibold">
                  {translating ? "Translating…" : "Show in English"}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showEn}
                  aria-labelledby="eng-label"
                  onClick={toggleEnglish}
                  disabled={translating}
                  className={`flex h-[30px] w-[52px] items-center rounded-full border-2 border-ink p-[3px] transition-colors ${
                    showEn ? "justify-end bg-plum" : "justify-start bg-sand"
                  }`}
                >
                  <span className={`size-5 rounded-full ${showEn ? "bg-white" : "bg-ink"}`} />
                </button>
              </div>
            )}
          </div>
          {note && <p role="status" className="mt-1 text-sm font-medium text-danger">{note}</p>}
          {showEn && !note && (
            <p className="mt-1 text-[13px] text-muted-ink">
              Editing the English names. The names as written on the bill stay as they are.
            </p>
          )}
          {rows.length > 0 && (
            <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_72px_76px_44px] gap-1.5 text-xs font-bold text-muted-ink">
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
                className="grid grid-cols-[minmax(0,1fr)_72px_76px_44px] items-center gap-x-1.5 gap-y-1 border-b-[1.5px] border-dashed border-line py-1.5 last:border-b-0"
              >
                <input
                  aria-label={`Item ${idx + 1} name${showEn ? " in English" : ""}`}
                  value={showEn ? enOf(r.name, r.name_en) : r.name}
                  placeholder={showEn && needsTranslation(r.name) ? r.name : undefined}
                  onChange={(e) =>
                    showEn
                      ? setRow(r.key, { name_en: e.target.value })
                      : setRow(r.key, { name: e.target.value, name_en: "" })
                  }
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
                <div className="col-span-3 flex items-center gap-2">
                  {showEn && needsTranslation(r.name) && (
                    <span className="min-w-0 flex-1 truncate text-[13px] text-muted-ink">{r.name}</span>
                  )}
                  <CategorySelect
                    label={`Item ${idx + 1} category`}
                    value={r.category}
                    onChange={(v) => setRow(r.key, { category: v })}
                  />
                </div>
                <PriceNote flag={flagOf(r)} />
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setRows((rs) => [...rs, { ...row(), category: rs.at(-1)?.category || category }])}
            className="mt-1.5 flex h-[46px] items-center justify-center gap-2 rounded-xl border-2 border-dashed border-plum text-base font-extrabold text-plum hover:bg-blush/30"
          >
            <Plus className="size-5" strokeWidth={2.4} />
            Add item
          </button>
        </section>

        {showGap && (
          <div
            ref={gapRef}
            tabIndex={-1}
            role="status"
            className="flex scroll-mb-40 flex-col gap-2.5 rounded-[14px] border-[1.5px] border-notice-edge bg-notice px-3.5 py-3 outline-none"
          >
            <div className="flex items-start gap-2.5 text-notice-ink">
              <AlertTriangle className="mt-0.5 size-5 flex-none text-danger" />
              <p className="text-[15px] leading-snug font-medium">
                {gap > 0 ? (
                  <>
                    Items add up to <b>{inr(itemSum)}</b>, but {scanned ? "the bill says" : "the total is"}{" "}
                    <b>{inr(totalNum)}</b>.{" "}
                    {scanned
                      ? <>{inr(gap)} isn&apos;t matched to an item. It may be tax, or a line that wasn&apos;t read.</>
                      : <>Add the rest as its own item, or change the total.</>}
                  </>
                ) : (
                  <>
                    Items add up to <b>{inr(itemSum)}</b>, more than the {scanned ? "bill " : ""}total of{" "}
                    <b>{inr(totalNum)}</b>.{" "}
                    {scanned ? "It may be a discount, or a misread amount." : "Fix an amount, or change the total."}
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pl-[30px]">
              {gap > 0 && (
                <button
                  type="button"
                  onClick={() => setRows((rs) => [...rs, { ...row(), name: "Other", category: "other", amount: String(gap) }])}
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
                Change total to {inr(itemSum)}
              </button>
              {!scanned && (
                <button
                  type="button"
                  onClick={() => save(true)}
                  disabled={saving}
                  className="min-h-10 px-3 text-sm font-bold text-notice-ink underline"
                >
                  Save anyway
                </button>
              )}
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
        <button type="button" onClick={() => save()} disabled={saving} className={btn.primary}>
          <Check className="size-[22px]" strokeWidth={2.6} />
          {saving ? "Saving…" : mode.kind === "edit" ? "Save changes" : "Save to khata"}
        </button>
        <p className="text-center text-[13px] text-muted-ink">{footerNote}</p>
      </div>
    </>
  );
}

function CategorySelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-8 max-w-[60%] shrink-0 rounded-full border-[1.5px] px-2.5 text-[13px] font-bold outline-none ${
        value ? "border-blush bg-blush text-plum" : "border-dashed border-edge bg-white text-muted-ink"
      } ml-auto`}
    >
      <option value="">Category?</option>
      {CATEGORIES.map((c) => (
        <option key={c.key} value={c.key}>{c.label}</option>
      ))}
    </select>
  );
}

// "₹40/kg — you usually pay ₹28/kg at Rythu Bazaar. ₹12 more." Shown under an
// item only when price memory found it clearly dearer than usual.
function PriceNote({ flag }: { flag: PriceFlag | null }) {
  if (!flag) return null;
  const where = flag.usualShop ? ` at ${flag.usualShop}` : flag.here ? " here" : "";
  return (
    <p className="col-span-4 flex items-start gap-1.5 rounded-lg bg-notice px-2.5 py-1.5 text-[13px] leading-snug font-medium text-notice-ink">
      <AlertTriangle className="mt-px size-4 flex-none text-danger" role="img" aria-label="Price alert" />
      <span>
        <b className="text-danger">{inr(flag.paid)}{flag.per}</b> — you usually pay {inr(flag.usual)}
        {flag.per}
        {where}. <span className="whitespace-nowrap">{inr(flag.extra)} more.</span>
      </span>
    </p>
  );
}
