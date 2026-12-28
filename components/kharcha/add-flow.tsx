"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarCheck, Check, ChevronLeft, ImageIcon, Mic, PenLine, ScanLine, X } from "lucide-react";
import type { DraftReceipt } from "@/lib/receipts";
import { Band } from "./band";
import { T, useLang } from "./lang";
import { tr } from "@/lib/i18n";
import { withMine } from "@/lib/i18n/examples";
import { ReceiptForm } from "./receipt-form";
import { VoiceButton } from "./voice-button";
import { btn } from "./ui";
import { shrink } from "@/lib/shrink-image";

type State =
  | { kind: "choose" }
  | { kind: "reading"; preview: string | null; startedAt: number }
  | { kind: "error"; preview: string | null; title: string; message: string; tips: boolean }
  | { kind: "speak"; error: string | null; heard: string | null }
  | { kind: "confirm"; source: "photo" | "manual" | "voice"; preview: string | null; draft: DraftReceipt; heard?: string; dropped?: number };

const closeIcon = <X className="size-6" strokeWidth={2.2} />;

export function AddFlow({ start, today, todayLabel }: { start: "choose" | "type" | "say"; today: string; todayLabel: string }) {
  const blank: DraftReceipt = { date: today, items: [] };
  const [state, setState] = useState<State>(
    start === "type"
      ? { kind: "confirm", source: "manual", preview: null, draft: blank }
      : start === "say"
        ? { kind: "speak", error: null, heard: null }
        : { kind: "choose" },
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
      // If the browser can't open it as a picture, send it as it is: the server
      // checks the real type and explains what will work.
      const blob = await shrink(file).catch(() => file);
      const form = new FormData();
      form.append("file", blob, blob === file ? file.name : "receipt.jpg");
      const res = await fetch("/api/receipts/parse", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (mine !== run.current) return; // cancelled
      if (!res.ok) {
        setState({
          kind: "error",
          preview,
          title: res.status === 429 ? "Today's scanning limit is reached" : res.status === 415 ? "That file type won't work" : res.status === 413 ? (body.reason === "pages" ? "That PDF has too many pages" : "That file is too big") : "Couldn't read this",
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
    const spoken = state.source === "voice";
    return (
      <>
        <Band
          title={typed ? "Type a kharcha" : "Check before saving"}
          subtitle={typed ? "Amount is all you need" : spoken ? "From what you said · fix anything wrong" : "Read from your photo · fix anything wrong"}
          left={
            <button
              type="button"
              aria-label="Back"
              onClick={() => {
                if (typed) return setState({ kind: "choose" });
                if (spoken) {
                  if (window.confirm("Discard what was heard?")) setState({ kind: "speak", error: null, heard: null });
                  return;
                }
                if (window.confirm("Discard what was read from this bill?")) setState({ kind: "choose" });
              }}
              className={btn.icon}
            >
              <ChevronLeft className="size-6" strokeWidth={2.2} />
            </button>
          }
        />
        <ReceiptForm initial={state.draft} mode={{ kind: "new", source: state.source, heard: state.heard, dropped: state.dropped }} preview={state.preview} />
      </>
    );
  }

  if (state.kind === "speak") {
    return (
      <>
        <Band
          title="Say it"
          subtitle="Any Indian language, or English"
          left={
            <button type="button" aria-label="Back" onClick={() => setState({ kind: "choose" })} className={btn.icon}>
              <ChevronLeft className="size-6" strokeWidth={2.2} />
            </button>
          }
        />
        <Speak
          error={state.error}
          heard={state.heard}
          onDraft={(draft, heard, dropped) => setState({ kind: "confirm", source: "voice", preview: null, draft, heard, dropped })}
          onError={(error, heard) => setState({ kind: "speak", error, heard })}
          onType={() => setState({ kind: "confirm", source: "manual", preview: null, draft: blank })}
        />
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
        <p className="text-[17px] font-semibold"><T>How do you want to add it?</T></p>
        <button type="button" onClick={() => cameraRef.current?.click()} className={choice}>
          <span className="flex size-16 flex-none items-center justify-center rounded-[18px] bg-plum text-white">
            <ScanLine className="size-8" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[22px] leading-tight font-extrabold"><T>Snap a bill</T></span>
            <span className="text-sm leading-snug font-medium text-muted-ink">Printed bill, handwritten slip or a UPI screenshot</span>
          </span>
        </button>
        <button type="button" onClick={() => setState({ kind: "speak", error: null, heard: null })} className={choice}>
          <span className="flex size-16 flex-none items-center justify-center rounded-[18px] bg-marigold text-plum-deep">
            <Mic className="size-8" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[22px] leading-tight font-extrabold"><T>Say it</T></span>
            <span className="text-sm leading-snug font-medium text-muted-ink">“Auto to office, forty rupees”, in Telugu, Hindi or English</span>
          </span>
        </button>
        <button type="button" onClick={() => setState({ kind: "confirm", source: "manual", preview: null, draft: blank })} className={choice}>
          <span className="flex size-16 flex-none items-center justify-center rounded-[18px] bg-teal text-white">
            <PenLine className="size-8" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[22px] leading-tight font-extrabold"><T>Type it</T></span>
            <span className="text-sm leading-snug font-medium text-muted-ink">Amount, where, and a short note</span>
          </span>
        </button>
        <Link href="/check" className={`${choice} no-underline hover:text-ink`}>
          <span className="flex size-16 flex-none items-center justify-center rounded-[18px] bg-cat-bills text-white">
            <CalendarCheck className="size-8" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[22px] leading-tight font-extrabold"><T>Check a monthly bill</T></span>
            <span className="text-sm leading-snug font-medium text-muted-ink">Milk, paper or water cans: catch days you were billed but away</span>
          </span>
        </Link>
        <button type="button" onClick={() => galleryRef.current?.click()} className="flex min-h-11 items-center gap-2 self-center text-base font-bold text-plum">
          <ImageIcon className="size-5" />
          <span><T inline>Pick a photo from gallery</T></span>
        </button>
        <p className="mt-auto rounded-[14px] bg-notice px-3.5 py-3 text-sm leading-normal font-medium text-notice-ink">
          You&apos;ll see everything we read and can fix it before anything is saved.
        </p>
      </main>
    </>
  );
}

// What a person might say. Shown in their own script: these are the kinds of
// sentences Dictate is built for, prices and all.
const EXAMPLES = [
  { text: "రైతు బజార్‌లో టమాటాలు 2 కిలోలు 80 రూపాయలు, ఉల్లిపాయలు 40", en: "Rythu Bazar: tomatoes 2 kg ₹80, onions ₹40" },
  { text: "कल ऑटो में 60 रुपये दिए", en: "Paid ₹60 for an auto yesterday" },
  { text: "Swiggy biryani 320 rupees", en: null },
];

function Speak({
  error,
  heard,
  onDraft,
  onError,
  onType,
}: {
  error: string | null;
  heard: string | null;
  onDraft: (draft: DraftReceipt, heard: string, dropped: number) => void;
  onError: (message: string | null, heard: string | null) => void;
  onType: () => void;
}) {
  // A sentence in the user's picked language first, when the list has none in its script.
  const lang = useLang();
  const mine = tr(lang, "Paid ₹60 for an auto yesterday");
  const examples = mine && withMine(EXAMPLES.map((e) => e.text), "Paid ₹60 for an auto yesterday", lang).includes(mine)
    ? [{ text: mine, en: "Paid ₹60 for an auto yesterday" }, ...EXAMPLES.filter((e) => e.en !== "Paid ₹60 for an auto yesterday")]
    : EXAMPLES;
  return (
    <main className="flex flex-1 flex-col gap-4 px-5 pt-1.5 pb-6">
      <p className="text-[17px] leading-snug font-semibold">
        Say what you bought, where, and what you paid. Up to 30 seconds.
      </p>
      <ul className="flex flex-col gap-2" aria-label="Things you could say">
        {examples.map((e) => (
          <li key={e.text} className="rounded-[14px] border-2 border-edge bg-white px-3.5 py-2.5">
            <span className="block text-[16px] leading-snug font-semibold text-ink">“{e.text}”</span>
            {e.en && <span className="block text-sm text-muted-ink">{e.en}</span>}
          </li>
        ))}
      </ul>

      {error && (
        <div role="alert" className="flex flex-col gap-1.5 rounded-[14px] border-[1.5px] border-notice-edge bg-notice px-3.5 py-3 text-notice-ink">
          <p className="text-[15px] leading-snug font-bold">{error}</p>
          {heard && <p className="text-[15px] leading-snug">Heard: “{heard}”</p>}
        </div>
      )}

      <div className="mt-auto flex flex-col gap-2.5">
        <VoiceButton
          endpoint="/api/receipts/speak"
          label={error ? "Try again" : "Tap and speak"}
          sendingLabel="Writing down what you said…"
          className={`${btn.primary} disabled:opacity-60`}
          onBody={(body) => {
            const draft = body.receipt as DraftReceipt | undefined;
            const said = typeof body.heard === "string" ? body.heard : "";
            if (draft && said) onDraft(draft, said, typeof body.dropped === "number" ? body.dropped : 0);
            else onError("Couldn't make a bill from that. Try again, or type it.", said || null);
          }}
          onError={(message, body) => {
            if (message === null) return onError(null, null);
            onError(message, typeof body?.heard === "string" ? body.heard : null);
          }}
        />
        <button type="button" onClick={onType} className={btn.outline}>
          <PenLine className="size-5" strokeWidth={2.2} />
          Type it instead
        </button>
        <p className="text-center text-sm text-muted-ink">Nothing is saved until you check it on the next screen.</p>
      </div>
    </main>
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
