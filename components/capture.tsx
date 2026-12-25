"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveReceipt } from "@/app/actions";
import type { DraftReceipt as Receipt } from "@/lib/receipts";

type State =
  | { kind: "idle" }
  | { kind: "reading"; preview: string | null }
  | { kind: "done"; preview: string | null; receipt: Receipt; elapsedMs: number }
  | { kind: "error"; preview: string | null; message: string };

const SOURCE_LABEL: Record<string, string> = {
  handwritten_slip: "Handwritten slip",
  printed_receipt: "Printed receipt",
  payment_screenshot: "Payment screenshot",
  bank_sms: "Bank message",
  food_delivery: "Food delivery order",
  other: "Document",
};

const inr = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

// Phone photos are often 5–12 MB; Vercel caps request bodies at 4.5 MB.
// Re-encode to a JPEG with a 2000px long edge, which keeps handwriting legible.
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 3_500_000) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", 0.85),
  );
}

export function Capture() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    setState({ kind: "reading", preview });
    try {
      const blob = await shrink(file);
      const form = new FormData();
      const name = blob === file ? file.name : "receipt.jpg";
      form.append("file", blob, name);
      const res = await fetch("/api/receipts/parse", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `Something went wrong (${res.status}).`);
      setState({ kind: "done", preview, receipt: body.receipt, elapsedMs: body.elapsedMs });
    } catch (err) {
      setState({
        kind: "error",
        preview,
        message: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const busy = state.kind === "reading";

  return (
    <div className="flex flex-col gap-6">
      <label
        className={`flex min-h-14 cursor-pointer items-center justify-center rounded-2xl px-6 text-lg font-semibold text-white shadow-sm transition active:scale-[0.98] ${
          busy ? "pointer-events-none bg-emerald-800/60" : "bg-emerald-700 hover:bg-emerald-800"
        }`}
      >
        {busy ? "Reading…" : state.kind === "idle" ? "Snap or upload a receipt" : "Try another"}
        <input
          ref={inputRef}
          type="file"
          accept="image/*,application/pdf"
          className="sr-only"
          disabled={busy}
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </label>

      {state.kind === "idle" && (
        <p className="text-center text-sm text-stone-500">
          Handwritten slips, printed bills and UPI screenshots all work, in any Indian language.
        </p>
      )}

      {state.kind !== "idle" && state.preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={state.preview}
          alt="Your receipt"
          className={`max-h-64 w-full rounded-xl object-contain bg-stone-100 ${busy ? "animate-pulse" : ""}`}
        />
      )}

      {busy && (
        <p className="text-center text-sm text-stone-500" aria-live="polite">
          Sarvam Vision is reading your receipt. This usually takes 5–15 seconds.
        </p>
      )}

      {state.kind === "error" && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
          {state.message}
        </p>
      )}

      {state.kind === "done" && (
        <Result
          receipt={state.receipt}
          elapsedMs={state.elapsedMs}
          onSaved={() => setState({ kind: "idle" })}
        />
      )}
    </div>
  );
}

function Result({
  receipt,
  elapsedMs,
  onSaved,
}: {
  receipt: Receipt;
  elapsedMs: number;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const items = receipt.items ?? [];

  function save() {
    setSaveError(null);
    startSaving(async () => {
      const res = await saveReceipt(receipt);
      if (res.ok) {
        onSaved();
        router.refresh();
      } else {
        setSaveError(res.error);
      }
    });
  }
  const itemSum = items.reduce((s, i) => s + (i.amount ?? 0), 0);
  const gap = receipt.total != null && items.length ? receipt.total - itemSum : 0;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            {SOURCE_LABEL[receipt.source_type ?? "other"] ?? "Document"}
            {receipt.date ? ` · ${receipt.date}` : ""}
          </p>
          <h2 className="text-lg font-semibold leading-snug break-words">{receipt.merchant || "Unknown shop"}</h2>
        </div>
        <p className="shrink-0 text-2xl font-bold tabular-nums">
          {receipt.total != null ? inr(receipt.total) : "—"}
        </p>
      </div>

      {items.length > 0 ? (
        <ul className="divide-y divide-stone-100">
          {items.map((it, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block truncate">{it.name}</span>
                {it.quantity && (
                  <span className="text-xs text-stone-500">
                    {it.quantity}
                    {it.unit_price != null ? ` × ${inr(it.unit_price)}` : ""}
                  </span>
                )}
              </span>
              <span className="shrink-0 tabular-nums">
                {it.amount != null ? inr(it.amount) : "—"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-stone-500">No line items — total only.</p>
      )}

      {items.length > 0 && Math.abs(gap) >= 1 && (
        <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
          Items add up to {inr(itemSum)}; the bill says {inr(receipt.total!)}.{" "}
          {inr(Math.abs(gap))} isn&apos;t matched to an item — it may be tax, a discount, or a
          line that wasn&apos;t read.
        </p>
      )}

      <p className="text-xs text-stone-400">Read in {(elapsedMs / 1000).toFixed(1)}s by Sarvam Vision.</p>

      {saveError && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {saveError}
        </p>
      )}
      <button
        type="button"
        onClick={save}
        disabled={saving || receipt.total == null}
        className="min-h-12 rounded-xl bg-stone-900 px-6 font-semibold text-white transition hover:bg-stone-800 active:scale-[0.98] disabled:opacity-50"
      >
        {saving ? "Saving…" : "Looks right — save"}
      </button>
    </section>
  );
}
