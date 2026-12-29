"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AlertTriangle, Camera, Check, ChevronDown, ChevronLeft, ImageIcon, Plus, Sparkles, X } from "lucide-react";
import type { DraftReceipt } from "@/lib/receipts";
import { shrink } from "@/lib/shrink-image";
import {
  WEEKDAYS, WEEKDAY_LABEL, awayOn, checkBill, dayRuns, daysIn, groupLabel, isMonth, lastMonth, qtyText,
  type Arrangement, type MonthlyCard, type Range, type Weekday,
} from "@/lib/vendor";
import { Band } from "./band";
import { T } from "./lang";
import { ReceiptForm } from "./receipt-form";
import { VoiceButton } from "./voice-button";
import { btn, inr } from "./ui";

// Check a monthly vendor bill (milk, newspaper, water cans). The vendor's card
// is read by Sarvam Doc AI (/api/vendor/read); the arrangement comes from the
// user, typed into boxes or described in words for Sarvam 105B to fill in
// (/api/vendor/arrangement). Every figure on the result is worked out in the
// browser by lib/vendor.ts. Adding the bill to the khata goes through the
// usual confirm-and-correct form.

// A card made for the demo (Nov 2026, 1 L a day, 1½ on Sundays, ₹62/L, every
// day marked), and the arrangement that goes with it. Trying it runs the real
// Doc AI read and the real 105B fill-in; the check then shows the 5 days away.
const SAMPLE_CARD = "/demo/milk-card.png";
const SAMPLE_TEXT = "1 litre a day, 1½ on Sundays, ₹62 a litre. We were away 10 to 14.";

const STORE = "kharcha.billcheck.v1"; // + ":" + user id: the arrangement minus away dates, for next month

type Form = { item: string; unit: string; daily: string; rate: string; weekdays: { day: Weekday; qty: string }[]; away: { from: string; to: string }[] };
// Each day starts empty: no check is shown until the user has said how the
// delivery works, so the page never claims a match with nothing to match.
const EMPTY: Form = { item: "", unit: "litre", daily: "", rate: "", weekdays: [], away: [] };

type Photo =
  | { kind: "none" }
  | { kind: "reading"; preview: string | null }
  | { kind: "read"; preview: string | null; card: MonthlyCard }
  | { kind: "error"; preview: string | null; message: string };

// aria-invalid turns the border red (a plain border-danger loses to border-ink).
const field = "h-[46px] w-full min-w-0 rounded-[10px] border-2 border-ink bg-white px-3 text-base font-semibold text-ink outline-none aria-invalid:border-danger aria-invalid:bg-[#fdecef]";
const small = "h-11 w-full min-w-0 rounded-[10px] border-2 border-ink bg-white px-2 text-center text-base font-semibold text-ink outline-none aria-invalid:border-danger aria-invalid:bg-[#fdecef]";
const label = "text-[13px] font-bold text-muted-ink";

const parseQty = (s: string) => {
  const t = s.trim().replace("½", ".5").replace("¼", ".25").replace("¾", ".75").replace(/^\./, "0.");
  const n = Number(t);
  return t && Number.isFinite(n) && n >= 0 && n <= 50 ? n : null;
};

// An away row the check can't use, so it is flagged rather than ignored.
const awayBad = (a: { from: string; to: string }, days: number) => {
  if (!a.from && !a.to) return false;
  const from = Number(a.from);
  const to = Number(a.to || a.from);
  return !(Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to <= days && from <= to);
};
const rateBad = (s: string) => s.trim() !== "" && !(Number(s.replace(/[₹,\s]/g, "")) > 0);

function toArrangement(f: Form, days: number): Arrangement | null {
  const daily = parseQty(f.daily);
  if (daily == null || rateBad(f.rate) || f.away.some((a) => awayBad(a, days))) return null;
  const weekdays: Partial<Record<Weekday, number>> = {};
  for (const w of f.weekdays) {
    const q = parseQty(w.qty);
    if (q != null) weekdays[w.day] = q;
  }
  const r = Number(f.rate.replace(/[₹,\s]/g, ""));
  const away = f.away
    .map((a) => ({ from: Number(a.from), to: Number(a.to || a.from) }))
    .filter((a) => Number.isInteger(a.from) && Number.isInteger(a.to) && a.from >= 1 && a.to <= 31 && a.from <= a.to);
  return { item: f.item.trim() || "Milk", unit: f.unit.trim() || "litre", daily, weekdays, rate: f.rate.trim() && r > 0 ? r : null, away };
}

function fromArrangement(a: Arrangement): Form {
  return {
    item: a.item,
    unit: a.unit,
    daily: qtyText(a.daily),
    rate: a.rate != null ? String(a.rate) : "",
    weekdays: WEEKDAYS.filter((w) => a.weekdays[w] != null).map((w) => ({ day: w, qty: qtyText(a.weekdays[w]!) })),
    away: a.away.map((r) => ({ from: String(r.from), to: String(r.to) })),
  };
}

const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const short = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });

const noSubscribe = () => () => {};
function readSaved(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function guessCategory(item: string): string {
  const s = item.toLowerCase();
  if (/paper|news|అఖ|अख़|अख/.test(s)) return "bills";
  if (/water|can|నీళ్ళ|पानी/.test(s)) return "bills";
  return "groceries";
}

export function BillCheck({ today, userId }: { today: string; userId: string }) {
  const storeKey = `${STORE}:${userId}`;
  const [photo, setPhoto] = useState<Photo>({ kind: "none" });
  const [form, setForm] = useState<Form>(EMPTY);
  const [month, setMonth] = useState(() => lastMonth(today));
  const [text, setText] = useState("");
  const [filling, setFilling] = useState(false);
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState<{ error: boolean; text: string } | null>(null);
  const [adding, setAdding] = useState<DraftReceipt | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const run = useRef(0);
  // True once the user names the item themselves; until then the card's name
  // ("Buffalo milk") wins over the generic one from their words ("Milk").
  const itemTyped = useRef(false);

  // Last month's arrangement (saved when a bill was added), offered as a chip.
  const saved = useSyncExternalStore(noSubscribe, () => readSaved(storeKey), () => null);

  const days = daysIn(month);
  const arrangement = useMemo(() => toArrangement(form, days), [form, days]);
  // The card as checked: what Doc AI read, with any date the user corrected.
  const [fixed, setFixed] = useState<Record<number, string>>({});
  const card = useMemo<MonthlyCard | null>(() => {
    if (photo.kind !== "read") return null;
    if (!Object.keys(fixed).length) return photo.card;
    const read = new Map((photo.card.days ?? []).map((d) => [Number(d.day), Number(d.quantity)]));
    for (const [d, v] of Object.entries(fixed)) read.set(Number(d), parseQty(v) ?? 0);
    return { ...photo.card, days: [...read].filter(([, q]) => q > 0).map(([day, quantity]) => ({ day, quantity })) };
  }, [photo, fixed]);
  const result = useMemo(() => (card && arrangement ? checkBill(arrangement, card, month) : null), [card, arrangement, month]);

  function set<K extends keyof Form>(k: K, v: Form[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    const mine = ++run.current;
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    setPhoto({ kind: "reading", preview });
    try {
      const blob = await shrink(file).catch(() => file); // the server explains a wrong file type
      const body = new FormData();
      body.append("file", blob, blob === file ? file.name : "card.jpg");
      const res = await fetch("/api/vendor/read", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (mine !== run.current) return;
      if (!res.ok) return setPhoto({ kind: "error", preview, message: data.error ?? `Something went wrong (${res.status}).` });
      const card = data.card as MonthlyCard;
      if (!card || (!card.days?.length && card.amount_total == null && card.quantity_total == null)) {
        return setPhoto({ kind: "error", preview, message: "No dates or amounts could be read from this picture. Try a sharper photo of the whole card." });
      }
      setPhoto({ kind: "read", preview, card });
      setFixed({});
      if (isMonth(card.month)) setMonth(card.month);
      setForm((f) => ({ ...f, item: (itemTyped.current && f.item.trim() ? f.item : card.item || f.item) || "", unit: f.unit === "litre" && card.unit ? card.unit : f.unit }));
    } catch {
      if (mine === run.current) setPhoto({ kind: "error", preview, message: "Check your connection and try again." });
    } finally {
      if (cameraRef.current) cameraRef.current.value = "";
      if (galleryRef.current) galleryRef.current.value = "";
    }
  }

  async function fill(said = text) {
    if (!said.trim() || filling) return;
    setFilling(true);
    setNote(null);
    try {
      const res = await fetch("/api/vendor/arrangement", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: said }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setNote({ error: true, text: data.error ?? "Couldn't read that. Fill the boxes instead." });
      const next = fromArrangement(data.arrangement as Arrangement);
      // Keep an item already named (from the card or typed): "Buffalo milk" beats "Milk".
      setForm((f) => ({ ...next, item: f.item.trim() || next.item }));
      setNote({ error: false, text: "Filled in below. Check each box." });
    } catch {
      setNote({ error: true, text: "Couldn't reach Kharcha. Fill the boxes instead." });
    } finally {
      setFilling(false);
    }
  }

  // Load the sample card and arrangement, through the same calls a real one uses.
  async function trySample() {
    setText(SAMPLE_TEXT);
    setForm(EMPTY);
    itemTyped.current = false;
    const fills = fill(SAMPLE_TEXT);
    try {
      const res = await fetch(SAMPLE_CARD);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      await onFile(new File([blob], "sample-milk-card.png", { type: blob.type || "image/png" }));
    } catch {
      setPhoto({ kind: "error", preview: null, message: "The sample card didn't load. Check your connection and try again." });
    }
    await fills;
  }

  function add(amount: number, qty: number | null) {
    if (!arrangement) return;
    try {
      localStorage.setItem(storeKey, JSON.stringify({ item: form.item, unit: form.unit, daily: form.daily, rate: form.rate, weekdays: form.weekdays }));
    } catch {}
    const rate = result?.rate ?? null;
    setAdding({
      source_type: "monthly_card",
      merchant: card?.vendor || undefined,
      date: today,
      total: amount,
      items: [{
        name: `${arrangement.item} (${short(month)})`,
        quantity: qty != null ? `${qtyText(qty)} ${arrangement.unit}` : undefined,
        unit_price: rate ?? undefined,
        amount,
        category: guessCategory(arrangement.item),
      }],
    });
  }

  if (adding) {
    return (
      <>
        <Band
          title="Check before saving"
          subtitle="Your monthly bill · fix anything wrong"
          left={<button type="button" aria-label="Back" onClick={() => setAdding(null)} className={btn.icon}><ChevronLeft className="size-6" strokeWidth={2.2} /></button>}
        />
        <ReceiptForm initial={adding} mode={{ kind: "new", source: "photo" }} preview={photo.kind === "none" ? null : photo.preview} />
      </>
    );
  }

  return (
    <>
      <Band
        title="Check a monthly bill"
        subtitle="Milk, newspaper, water cans"
        left={<Link href="/add" aria-label="Back" className={btn.icon}><ChevronLeft className="size-6" strokeWidth={2.2} /></Link>}
      />
      <main className="flex flex-1 flex-col gap-5 px-5 pt-1.5 pb-8">
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />
        <input ref={galleryRef} type="file" accept="image/*,application/pdf" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />

        <div className="flex flex-col gap-2.5 rounded-[18px] border-2 border-ink bg-white p-4 shadow-khata">
          <p className="text-[16px] leading-snug font-semibold text-ink">
            For things delivered to your door every day and paid once a month: milk, the newspaper, water cans.
          </p>
          <p className="text-[15px] leading-snug font-medium text-ink-soft">
            The vendor marks each day on a card and hands you a total. Photograph that card, tell Kharcha your usual
            arrangement, and it checks every date: days you were away but still billed, a changed rate, and a total
            that doesn&apos;t add up.
          </p>
          {photo.kind === "none" && (
            <button type="button" onClick={trySample} className={`${btn.outline} mt-1`}>
              <Sparkles className="size-5" /> <span><T inline>Try with a sample card</T></span>
            </button>
          )}
        </div>

        {/* 1. The card */}
        <section aria-labelledby="bc-card" className="flex flex-col gap-2.5">
          <h2 id="bc-card" className="text-[19px] font-extrabold text-plum"><T>{"The vendor's card"}</T></h2>
          {photo.kind === "none" ? (
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <button type="button" onClick={() => cameraRef.current?.click()} className={btn.primary}>
                <Camera className="size-5" /> Snap the card
              </button>
              <button type="button" onClick={() => galleryRef.current?.click()} aria-label="Pick a photo from gallery" className={`${btn.outline} w-14 px-0`}>
                <ImageIcon className="size-5" />
              </button>
            </div>
          ) : (
            <CardSummary photo={photo} month={month} onRetake={() => cameraRef.current?.click()} onPick={() => galleryRef.current?.click()} />
          )}
          {card && (
            <CardDays card={photo.kind === "read" ? photo.card : card} days={days} unit={form.unit || "unit"} away={arrangement?.away ?? []} fixed={fixed} open={!!result?.diffs.length} onFix={(d, v) => setFixed((f) => ({ ...f, [d]: v }))} />
          )}
        </section>

        {/* 2. The arrangement */}
        <section aria-labelledby="bc-arr" className="flex flex-col gap-3">
          <h2 id="bc-arr" className="text-[19px] font-extrabold text-plum"><T>How the delivery works</T></h2>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={600}
            rows={2}
            placeholder="1 litre a day, 1½ on Sundays, ₹62 a litre. We were away 10 to 14."
            disabled={filling || listening}
            aria-label="Describe the delivery in your own words"
            className="w-full resize-none rounded-[14px] border-2 border-ink bg-cream px-3.5 py-3 text-[16px] leading-snug font-medium text-ink outline-none placeholder:text-pale focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-70"
          />
          <div className="grid grid-cols-2 gap-2">
            <VoiceButton
              onText={(t) => setText((cur) => (cur.trim() ? `${cur.trim()} ${t}` : t))}
              onError={(m) => setNote(m ? { error: true, text: m } : null)}
              onBusy={setListening}
              disabled={filling}
              label="Say it"
            />
            <button type="button" onClick={() => fill()} disabled={!text.trim() || filling || listening} className="inline-flex h-12 items-center justify-center gap-2 rounded-[14px] bg-plum px-3 text-[16px] font-extrabold text-white disabled:opacity-50">
              <Sparkles className="size-5" aria-hidden="true" /> {filling ? "Reading…" : "Fill in"}
            </button>
          </div>
          {saved && !text && (
            <button
              type="button"
              onClick={() => {
                try {
                  setForm({ ...EMPTY, ...JSON.parse(saved), away: [] });
                  itemTyped.current = true;
                  setNote({ error: false, text: "Last month's arrangement filled in. Add any days away." });
                } catch {}
              }}
              className="self-start rounded-full border-[1.5px] border-edge bg-cream px-3 py-2 text-left text-[14px] font-semibold text-ink-soft hover:border-ink"
            >
              Same as last time
            </button>
          )}
          {note && <p role={note.error ? "alert" : "status"} className={`text-[14px] font-semibold ${note.error ? "text-danger" : "text-mint-ink"}`}>{note.text}</p>}

          <div className="grid grid-cols-[1fr_1fr] gap-2.5">
            <div className="flex flex-col gap-1">
              <label htmlFor="bc-item" className={label}>What comes</label>
              <input id="bc-item" value={form.item} onChange={(e) => {
                itemTyped.current = true;
                set("item", e.target.value);
              }} placeholder="Milk" className={field} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="bc-unit" className={label}>Counted in</label>
              <input id="bc-unit" value={form.unit} onChange={(e) => set("unit", e.target.value)} placeholder="litre" className={field} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="bc-daily" className={label}>Each day</label>
              <input id="bc-daily" inputMode="decimal" value={form.daily} onChange={(e) => set("daily", e.target.value)} placeholder="1" aria-invalid={form.daily.trim() !== "" && parseQty(form.daily) == null} className={field} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="bc-rate" className={label}>Rate, ₹ per {form.unit || "unit"}</label>
              <input id="bc-rate" inputMode="decimal" value={form.rate} onChange={(e) => set("rate", e.target.value)} placeholder={photo.kind === "read" && photo.card.rate ? `Card says ${photo.card.rate}` : "62"} aria-invalid={rateBad(form.rate)} className={field} />
            </div>
          </div>

          {form.weekdays.map((w, i) => (
            <div key={i} className="grid grid-cols-[1fr_76px_44px] items-end gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor={`bc-wd-${i}`} className={label}>Different on</label>
                <select id={`bc-wd-${i}`} value={w.day} onChange={(e) => set("weekdays", form.weekdays.map((x, j) => (j === i ? { ...x, day: e.target.value as Weekday } : x)))} className={field}>
                  {WEEKDAYS.map((d) => <option key={d} value={d}>{WEEKDAY_LABEL[d]}</option>)}
                </select>
              </div>
              <input aria-label={`Quantity on ${WEEKDAY_LABEL[w.day]}`} inputMode="decimal" value={w.qty} onChange={(e) => set("weekdays", form.weekdays.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} className={small} />
              <button type="button" aria-label={`Remove ${WEEKDAY_LABEL[w.day]}`} onClick={() => set("weekdays", form.weekdays.filter((_, j) => j !== i))} className="flex size-11 items-center justify-center rounded-[10px] text-muted-ink hover:text-ink"><X className="size-5" /></button>
            </div>
          ))}
          {form.away.map((a, i) => (
            <div key={i} className="grid grid-cols-[1fr_76px_76px_44px] items-end gap-2">
              <span className="pb-3 text-[15px] font-bold text-ink">Away, no delivery</span>
              <div className="flex flex-col gap-1">
                <label htmlFor={`bc-af-${i}`} className={label}>From</label>
                <input id={`bc-af-${i}`} inputMode="numeric" value={a.from} onChange={(e) => set("away", form.away.map((x, j) => (j === i ? { ...x, from: e.target.value.replace(/\D/g, "").slice(0, 2) } : x)))} aria-invalid={awayBad(a, days)} className={small} />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`bc-at-${i}`} className={label}>To</label>
                <input id={`bc-at-${i}`} inputMode="numeric" value={a.to} onChange={(e) => set("away", form.away.map((x, j) => (j === i ? { ...x, to: e.target.value.replace(/\D/g, "").slice(0, 2) } : x)))} placeholder={a.from} aria-invalid={awayBad(a, days)} className={small} />
              </div>
              <button type="button" aria-label="Remove these dates" onClick={() => set("away", form.away.filter((_, j) => j !== i))} className="flex size-11 items-center justify-center rounded-[10px] text-muted-ink hover:text-ink"><X className="size-5" /></button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {form.weekdays.length < 3 && (
              <button type="button" onClick={() => set("weekdays", [...form.weekdays, { day: WEEKDAYS.find((d) => !form.weekdays.some((w) => w.day === d)) ?? "sun", qty: "" }])} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-[1.5px] border-edge bg-white px-3 text-[14px] font-bold text-ink-soft hover:border-ink">
                <Plus className="size-4" /> A different day
              </button>
            )}
            {form.away.length < 4 && (
              <button type="button" onClick={() => set("away", [...form.away, { from: "", to: "" }])} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-[1.5px] border-edge bg-white px-3 text-[14px] font-bold text-ink-soft hover:border-ink">
                <Plus className="size-4" /> Days away
              </button>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="bc-month" className={label}>Month billed</label>
            <input id="bc-month" type="month" value={month} max={today.slice(0, 7)} onChange={(e) => isMonth(e.target.value) && setMonth(e.target.value)} className={field} />
          </div>
        </section>

        {/* 3. The check */}
        {result && arrangement && card && <Result r={result} a={arrangement} card={card} onAdd={add} />}
        {!result && photo.kind === "read" && (
          <p role="status" className="rounded-[14px] bg-notice px-3.5 py-3 text-[15px] font-medium text-notice-ink">
            {form.away.some((a) => awayBad(a, days))
              ? `Check the days away: From and To must be dates in ${monthName(month)}, From first.`
              : rateBad(form.rate)
                ? "Enter the rate as a number, like 62."
                : "Say how the delivery works, or fill in Each day, to see the check."}
          </p>
        )}
      </main>
    </>
  );
}

function CardSummary({ photo, month, onRetake, onPick }: { photo: Exclude<Photo, { kind: "none" }>; month: string; onRetake: () => void; onPick: () => void }) {
  const card = photo.kind === "read" ? photo.card : null;
  return (
    <div className="flex flex-col gap-2.5 rounded-[14px] border-2 border-ink bg-white p-2.5">
      <div className="flex items-center gap-3">
        {photo.preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.preview} alt="The vendor's card" className={`h-[72px] w-14 flex-none rounded object-cover ${photo.kind === "reading" ? "animate-pulse" : ""}`} />
        ) : (
          <span className="h-[72px] w-14 flex-none rounded bg-sand" aria-hidden="true" />
        )}
        <div className="flex min-w-0 flex-1 flex-col" role="status">
          {photo.kind === "reading" && (
            <>
              <span className="text-base font-bold">Reading the card…</span>
              <span className="text-sm text-muted-ink">Sarvam Doc AI reads every date. About 10 to 20 seconds; fill in the delivery meanwhile.</span>
            </>
          )}
          {photo.kind === "error" && (
            <>
              <span className="text-base font-bold text-danger">Couldn&apos;t read this</span>
              <span className="text-sm text-muted-ink">{photo.message}</span>
            </>
          )}
          {card && (
            <>
              <span className="truncate text-base font-bold">{card.vendor || "Vendor's card"}</span>
              <span className="text-sm text-muted-ink">
                {monthName(month)} · {card.days?.length ? `${card.days.length} dates marked` : "total only"}
                {card.amount_total != null ? ` · billed ${inr(card.amount_total)}` : ""}
              </span>
            </>
          )}
        </div>
      </div>
      {photo.kind !== "reading" && (
        <div className="flex gap-4 pl-1">
          <button type="button" onClick={onRetake} className="min-h-10 text-[15px] font-bold text-plum underline">Retake</button>
          <button type="button" onClick={onPick} className="min-h-10 text-[15px] font-bold text-plum underline">Pick another</button>
        </div>
      )}
    </div>
  );
}

// Every date as Doc AI read it, editable: a misread box is fixed here, the
// same confirm-and-correct rule as a scanned bill. Open by default when the
// check finds days that don't line up. Days you were away are marked, and
// stand out when the card still shows a delivery on them.
function CardDays({ card, days, unit, away, fixed, open, onFix }: { card: MonthlyCard; days: number; unit: string; away: Range[]; fixed: Record<number, string>; open: boolean; onFix: (day: number, v: string) => void }) {
  const read = new Map((card.days ?? []).map((d) => [Number(d.day), Number(d.quantity)]));
  const marked = [...read.values()].filter((q) => q > 0).length;
  if (!marked) return null;
  const changed = Object.keys(fixed).length;
  return (
    <details open={open} className="group rounded-[14px] border-2 border-edge bg-white">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3 text-[15px] font-bold text-ink">
        <span className="flex-1">Dates read from the card ({marked}){changed ? ` · ${changed} fixed by you` : ""}</span>
        <span className="text-[13px] font-semibold text-muted-ink">Check or fix</span>
        <ChevronDown className="size-4 text-muted-ink transition group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-2 px-3 pb-3">
        <p className="text-[13px] text-muted-ink">How much came on each date ({unit}), as read. Change any box that doesn&apos;t match the card; leave it empty for no delivery.</p>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
            const v = fixed[d] ?? (read.get(d) ? qtyText(read.get(d)!) : "");
            const off = awayOn(away, d);
            const billed = off && (fixed[d] !== undefined ? !/^\s*0*\s*$/.test(v) : (read.get(d) ?? 0) > 0);
            return (
              <label key={d} className="flex flex-col items-center gap-0.5">
                <span className={`text-[11px] font-semibold ${off ? "text-danger" : "text-muted-ink"}`}>{d}</span>
                <input
                  inputMode="decimal"
                  value={v}
                  onChange={(e) => onFix(d, e.target.value.slice(0, 4))}
                  aria-label={`Date ${d}${off ? (billed ? ", away but billed" : ", away") : ""}`}
                  className={`h-11 w-full min-w-0 rounded-md border-[1.5px] px-0 text-center text-[14px] font-semibold outline-none focus:border-ink ${
                    fixed[d] !== undefined ? "border-plum bg-blush/40" : billed ? "border-danger bg-notice text-danger" : off ? "border-dashed border-notice-edge bg-notice/60" : "border-edge bg-cream"
                  }`}
                />
              </label>
            );
          })}
        </div>
        {away.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-ink">
            <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-[1.5px] border-dashed border-notice-edge bg-notice/60" aria-hidden="true" />Away</span>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-[1.5px] border-danger bg-notice" aria-hidden="true" />Away, but on the card</span>
          </p>
        )}
      </div>
    </details>
  );
}

function Result({ r, a, card, onAdd }: { r: ReturnType<typeof checkBill>; a: Arrangement; card: MonthlyCard; onAdd: (amount: number, qty: number | null) => void }) {
  const u = a.unit;
  const away = r.diffs.filter((d) => d.away && d.card > 0);
  const more = r.diffs.filter((d) => !d.away && d.card > d.expected);
  const less = r.diffs.filter((d) => !d.away && d.card < d.expected);
  const awayDates = a.away.map((x) => (x.from === x.to ? `${x.from}` : `${x.from}–${x.to}`)).join(", ");
  const tone =
    r.verdict === "over" ? "border-danger bg-[#fdecef]" : r.verdict === "match" ? "border-teal bg-mint/40" : "border-ink bg-white";

  return (
    <section aria-labelledby="bc-result" className="flex flex-col gap-3">
      <h2 id="bc-result" className="text-[19px] font-extrabold text-plum"><T>The check</T></h2>
      <div className={`flex flex-col gap-1 rounded-[16px] border-2 p-4 ${tone}`} role="status">
        <span className="text-[22px] leading-tight font-extrabold text-ink">
          {r.verdict === "over" && r.difference != null && <>{inr(r.difference)} more than your arrangement</>}
          {r.verdict === "under" && r.difference != null && <>{inr(-r.difference)} less than your arrangement</>}
          {r.verdict === "match" && <>Matches your arrangement</>}
          {r.verdict === "unknown" && <>Add the rate to finish the check</>}
        </span>
        {r.verdict !== "unknown" && (
          <span className="text-[15px] font-medium text-ink-soft">
            Card: {inr(r.billedAmount)}{r.billedQty != null ? ` for ${qtyText(r.billedQty)} ${u}` : ""} · Expected: {inr(r.expectedAmount)} for {qtyText(r.expectedQty)} {u}
          </span>
        )}
      </div>

      {/* The worked sum */}
      <div className="flex flex-col gap-1.5 rounded-[14px] border-2 border-ink bg-white p-3.5">
        <span className="text-[13px] font-bold text-muted-ink">By your arrangement, {monthName(r.month)} ({r.days} days)</span>
        <ul className="flex flex-col gap-1 text-[16px] font-semibold tabular-nums">
          {r.groups.map((g) => (
            <li key={g.qty} className="flex justify-between gap-3">
              <span>{g.days} {groupLabel(a, g.qty)} × {qtyText(g.qty)} {u}</span>
              <span>{qtyText(Math.round(g.days * g.qty * 100) / 100)} {u}</span>
            </li>
          ))}
          {r.awayDays > 0 && (
            <li className="flex justify-between gap-3 text-muted-ink">
              <span>{r.awayDays} {r.awayDays === 1 ? "day" : "days"} away ({awayDates})</span>
              <span>0</span>
            </li>
          )}
          <li className="mt-1 flex justify-between gap-3 border-t-[1.5px] border-dashed border-line pt-1.5">
            <span>{qtyText(r.expectedQty)} {u}{r.rate != null ? ` × ${inr(r.rate)}` : ""}</span>
            <span className="font-extrabold">{r.expectedAmount != null ? inr(r.expectedAmount) : "–"}</span>
          </li>
        </ul>
        {a.rate == null && r.rate != null && <span className="text-[13px] text-muted-ink">Using the card&apos;s rate; type yours above if it differs.</span>}
      </div>

      {/* What doesn't line up */}
      {(away.length > 0 || more.length > 0 || less.length > 0 || r.boxesVsTotal || r.qtyTimesRate || r.rateDiff) && (
        <ul className="flex flex-col gap-2 rounded-[14px] border-[1.5px] border-notice-edge bg-notice px-3.5 py-3 text-[15px] leading-snug font-medium text-notice-ink">
          {away.length > 0 && <Line>The card shows {a.item.toLowerCase()} on <b>{dayRuns(away.map((d) => d.day))} {short(r.month)}</b>, when you were away.</Line>}
          {more.map((d) => <Line key={`m${d.day}`}>On <b>{d.day} {short(r.month)}</b> the card shows {qtyText(d.card)} {u}; you usually get {qtyText(d.expected)}.</Line>)}
          {less.length > 0 && <Line>Less than usual on <b>{dayRuns(less.map((d) => d.day))} {short(r.month)}</b>. Fine if it didn&apos;t come those days.</Line>}
          {r.boxesVsTotal && <Line>The card&apos;s boxes add up to <b>{qtyText(r.boxesVsTotal.boxes)} {u}</b>, but it says {qtyText(r.boxesVsTotal.written)} {u}.</Line>}
          {r.qtyTimesRate && <Line>{qtyText(card.quantity_total!)} × {inr(card.rate!)} is <b>{inr(r.qtyTimesRate.product)}</b>, but the card says {inr(r.qtyTimesRate.written)}.</Line>}
          {r.diffs.length > 0 && <li className="pl-6 text-[14px]">If a date was read wrong, fix it under &ldquo;Dates read from the card&rdquo;.</li>}
          {r.rateDiff && <Line>The card charges <b>{inr(r.rateDiff.card)}</b> a {u}; you said {inr(r.rateDiff.agreed)}.</Line>}
        </ul>
      )}
      {r.verdict === "match" && !r.boxesVsTotal && !r.qtyTimesRate && (
        <p className="flex items-center gap-2 text-[15px] font-semibold text-mint-ink"><Check className="size-5" /> Every date on the card lines up.</p>
      )}
      {r.previousBalance != null && (
        <p className="text-[14px] text-muted-ink">The card also carries an old balance of {inr(r.previousBalance)}, not part of this check.</p>
      )}
      {!r.hasGrid && <p className="text-[14px] text-muted-ink">No per-date marks were read, so only the totals are compared.</p>}

      <div className="flex flex-col gap-2.5 pt-1">
        {r.verdict === "over" && r.expectedAmount != null && (
          <button type="button" onClick={() => onAdd(r.expectedAmount!, r.expectedQty)} className={btn.primary}>
            Add {inr(r.expectedAmount)} to my khata
          </button>
        )}
        {r.billedAmount != null && (
          <button type="button" onClick={() => onAdd(r.billedAmount!, r.billedQty)} className={r.verdict === "over" ? btn.outline : btn.primary}>
            Add {inr(r.billedAmount)}{r.verdict === "over" ? " as billed" : " to my khata"}
          </button>
        )}
        <p className="text-center text-sm text-muted-ink">You&apos;ll check it once more before it&apos;s saved.</p>
      </div>
    </section>
  );
}

function Line({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <AlertTriangle className="mt-0.5 size-4 flex-none text-danger" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}
