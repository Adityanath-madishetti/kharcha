"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ImageIcon, Mic, PenLine, ScanLine, X } from "lucide-react";
import type { DraftReceipt } from "@/lib/receipts";
import { Band } from "./band";
import { ReceiptForm } from "./receipt-form";
import { btn, Soon } from "./ui";

type State =
  | { kind: "choose" }
  | { kind: "reading"; preview: string | null; startedAt: number }
  | { kind: "error"; preview: string | null; title: string; message: string; tips: boolean }
  | { kind: "confirm"; source: "photo" | "manual"; preview: string | null; draft: DraftReceipt };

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

const closeIcon = <X className="size-6" strokeWidth={2.2} />;

export function AddFlow({ startTyping, today, todayLabel }: { startTyping: boolean; today: string; todayLabel: string }) {
  const blank: DraftReceipt = { date: today, items: [] };
  const [state, setState] = useState<State>(
    startTyping ? { kind: "confirm", source: "manual", preview: null, draft: blank } : { kind: "choose" },
  );
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const run = useRef(0);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const mine = ++run.current;
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    setState({ kind: "reading", preview, startedAt: Date.now() });
    try {
      const blob = await shrink(file);
      const form = new FormData();
      form.append("file", blob, blob === file ? file.name : "receipt.jpg");
      const res = await fetch("/api/receipts/parse", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (mine !== run.current) return; // cancelled
      if (!res.ok) {
        setState({
          kind: "error",
          preview,
          title: res.status === 415 ? "That file type won't work" : res.status === 413 ? "That file is too big" : "Couldn't read this",
          message: body.error ?? `Something went wrong (${res.status}).`,
          tips: res.status >= 500,
        });
        return;
      }
      const draft = body.receipt as DraftReceipt;
      if (draft.total == null && !(draft.items?.length)) {
        setState({
          kind: "error",
          preview,
          title: "We couldn't find a bill here",
          message: "No total or items could be read from this picture.",
          tips: true,
        });
        return;
      }
      setState({ kind: "confirm", source: "photo", preview, draft });
    } catch {
      if (mine !== run.current) return;
      setState({ kind: "error", preview, title: "Couldn't read this", message: "Check your connection and try again.", tips: false });
    } finally {
      if (cameraRef.current) cameraRef.current.value = "";
      if (galleryRef.current) galleryRef.current.value = "";
    }
  }

  const pickers = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={galleryRef} type="file" accept="image/*,application/pdf" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />
    </>
  );

  if (state.kind === "confirm") {
    const typed = state.source === "manual";
    return (
      <>
        <Band
          title={typed ? "Type a kharcha" : "Check before saving"}
          subtitle={typed ? "Amount is all you need" : "Read from your photo · fix anything wrong"}
          left={
            <button
              type="button"
              aria-label="Back"
              onClick={() => {
                if (typed || window.confirm("Discard what was read from this bill?")) setState({ kind: "choose" });
              }}
              className={btn.icon}
            >
              <ChevronLeft className="size-6" strokeWidth={2.2} />
            </button>
          }
        />
        <ReceiptForm initial={state.draft} mode={{ kind: "new", source: state.source }} preview={state.preview} />
      </>
    );
  }

  if (state.kind === "reading") {
    return (
      <>
        <Band
          title="Reading your bill"
          subtitle="This takes 5 to 25 seconds"
          left={
            <button type="button" aria-label="Cancel" onClick={() => { run.current++; setState({ kind: "choose" }); }} className={btn.icon}>
              {closeIcon}
            </button>
          }
        />
        <Reading preview={state.preview} startedAt={state.startedAt} onCancel={() => { run.current++; setState({ kind: "choose" }); }} />
      </>
    );
  }

  if (state.kind === "error") {
    return (
      <>
        <Band title={state.title} subtitle="Nothing was saved" left={<Link href="/" aria-label="Close" className={btn.icon}>{closeIcon}</Link>} />
        <main className="flex flex-1 flex-col gap-5 px-6 pt-1.5 pb-6">
          {pickers}
          {state.preview && (
            <div className="relative self-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={state.preview} alt="The picture you chose" className="h-[220px] w-[170px] rounded-xl border-2 border-ink object-cover opacity-80" />
              <span aria-hidden="true" className="absolute -top-3.5 -right-3.5 flex size-11 items-center justify-center rounded-full border-[3px] border-cream bg-danger text-2xl font-extrabold text-white">!</span>
            </div>
          )}
          <div className="flex flex-col gap-1.5 text-center">
            <h2 className="text-2xl leading-tight font-extrabold text-plum">{state.title}</h2>
            <p className="text-base text-muted-ink">{state.message}</p>
          </div>
          {state.tips && (
            <ul className="flex flex-col gap-2 rounded-[14px] bg-notice px-4 py-3.5 text-[15px] font-medium text-notice-ink">
              <li>Hold the phone still for a second</li>
              <li>Keep the whole bill inside the frame</li>
              <li>Face a light, not a window behind the bill</li>
            </ul>
          )}
          <div className="mt-auto flex flex-col gap-2.5">
            <button type="button" onClick={() => cameraRef.current?.click()} className={btn.primary}>
              <ScanLine className="size-[22px]" strokeWidth={2.4} />
              Try another photo
            </button>
            <button type="button" onClick={() => setState({ kind: "confirm", source: "manual", preview: null, draft: blank })} className={btn.outline}>
              <PenLine className="size-5" strokeWidth={2.2} />
              Type it instead
            </button>
          </div>
        </main>
      </>
    );
  }

  const choice =
    "flex flex-1 items-center gap-4 rounded-[18px] border-2 border-ink bg-white p-4 text-left text-ink shadow-khata transition active:translate-y-0.5 active:shadow-none";
  return (
    <>
      <Band title="Add a kharcha" subtitle={todayLabel} left={<Link href="/" aria-label="Close" className={btn.icon}>{closeIcon}</Link>} />
      <main className="flex flex-1 flex-col gap-3.5 px-5 pt-1.5 pb-6">
        {pickers}
        <p className="text-[17px] font-semibold">How do you want to add it?</p>
        <button type="button" onClick={() => cameraRef.current?.click()} className={choice}>
          <span className="flex size-16 flex-none items-center justify-center rounded-[18px] bg-plum text-white">
            <ScanLine className="size-8" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[22px] leading-tight font-extrabold">Snap a bill</span>
            <span className="text-sm leading-snug font-medium text-muted-ink">Printed bill, handwritten slip or a UPI screenshot</span>
          </span>
        </button>
        <div aria-disabled="true" className={`${choice} cursor-not-allowed opacity-60 shadow-none`}>
          <span className="flex size-16 flex-none items-center justify-center rounded-[18px] bg-marigold text-plum-deep">
            <Mic className="size-8" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[22px] leading-tight font-extrabold">Say it <Soon /></span>
            <span className="text-sm leading-snug font-medium text-muted-ink">“Auto to office, forty rupees”, in Telugu, Hindi or English</span>
          </span>
        </div>
        <button type="button" onClick={() => setState({ kind: "confirm", source: "manual", preview: null, draft: blank })} className={choice}>
          <span className="flex size-16 flex-none items-center justify-center rounded-[18px] bg-teal text-white">
            <PenLine className="size-8" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[22px] leading-tight font-extrabold">Type it</span>
            <span className="text-sm leading-snug font-medium text-muted-ink">Amount, where, and a short note</span>
          </span>
        </button>
        <button type="button" onClick={() => galleryRef.current?.click()} className="flex min-h-11 items-center gap-2 self-center text-base font-bold text-plum">
          <ImageIcon className="size-5" />
          Pick a photo from gallery
        </button>
        <p className="mt-auto rounded-[14px] bg-notice px-3.5 py-3 text-sm leading-normal font-medium text-notice-ink">
          You&apos;ll see everything we read and can fix it before anything is saved.
        </p>
      </main>
    </>
  );
}

// Progress is paced by time, not reported by Doc AI, so it shows steps and an
// easing bar but never a count or a seconds-left figure it can't know.
const STEPS = [
  { label: "Reading the bill", at: 0 },
  { label: "Finding items", at: 4000 },
  { label: "Adding up", at: 9000 },
];

function Reading({ preview, startedAt, onCancel }: { preview: string | null; startedAt: number; onCancel: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const elapsed = now - startedAt;
  const pct = Math.round(95 * (1 - Math.exp(-elapsed / 9000)));
  const current = STEPS.reduce((c, s, i) => (elapsed >= s.at ? i : c), 0);

  return (
    <main className="flex flex-1 flex-col gap-[22px] px-6 pt-1.5 pb-6">
      <div className="relative h-[232px] w-[180px] self-center overflow-hidden rounded-xl border-2 border-ink bg-white shadow-khata-lg">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="The bill you took" className="size-full object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center text-sm text-muted-ink">PDF</span>
        )}
        <div aria-hidden="true" className="k-scan absolute inset-x-0 h-1 bg-orange shadow-[0_0_0_6px_rgba(255,194,26,0.35)]" />
      </div>
      <div role="progressbar" aria-label="Reading progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="flex flex-col gap-1.5">
        <div className="h-2.5 rounded-full bg-sand">
          <div className="h-full rounded-full bg-plum transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ol className="flex flex-col gap-3.5">
        {STEPS.map((s, i) => (
          <li key={s.label} className="flex items-center gap-3">
            {i < current ? (
              <span className="flex size-[30px] flex-none items-center justify-center rounded-full bg-teal text-white">
                <Check className="size-[18px]" strokeWidth={3} />
              </span>
            ) : i === current ? (
              <span className="flex size-[30px] flex-none items-center justify-center rounded-full border-[3px] border-plum">
                <span className="k-pulse size-3 rounded-full bg-plum" />
              </span>
            ) : (
              <span className="size-[30px] flex-none rounded-full border-2 border-dashed border-pale" />
            )}
            <span className={`text-[17px] ${i === current ? "font-extrabold text-ink" : i < current ? "font-semibold text-muted-ink" : "font-semibold text-faint-ink"}`}>
              {s.label}
            </span>
          </li>
        ))}
      </ol>
      <button type="button" onClick={onCancel} className="mt-auto min-h-11 self-center px-5 text-base font-bold text-muted-ink underline">
        Cancel
      </button>
    </main>
  );
}
