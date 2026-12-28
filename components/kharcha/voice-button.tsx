"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mic, Square, X } from "lucide-react";

// Hold a short voice note, send it to Saaras (/api/speech), hand back the text.
// With `endpoint` + `onBody` it posts to another voice route instead (Say it
// sends the clip to /api/receipts/speak, which uses Sarvam Dictate) and hands
// back that route's whole JSON reply.
// Saaras's REST limit is 30 seconds, so recording stops itself at 30 s and the
// time left is always on screen. The text goes back to a box the user can edit:
// nothing is acted on straight from speech.

const LIMIT = 30;
// Stop half a second early: the timer ticks every 200 ms and the clock starts
// just after the recorder does, so stopping at exactly 0 sometimes produced a
// clip a fraction over 30 s, which Saaras rejects outright.
const STOP_AT = LIMIT - 0.5;
const MIN_SECONDS = 0.7;
const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

const LANGUAGE_NAME: Record<string, string> = {
  "te-IN": "Telugu", "hi-IN": "Hindi", "ta-IN": "Tamil", "kn-IN": "Kannada", "ml-IN": "Malayalam",
  "mr-IN": "Marathi", "bn-IN": "Bengali", "gu-IN": "Gujarati", "pa-IN": "Punjabi", "od-IN": "Odia",
  "en-IN": "English", "ur-IN": "Urdu", "as-IN": "Assamese",
};

export function languageName(code: string | null | undefined): string | null {
  return code ? (LANGUAGE_NAME[code] ?? null) : null;
}

function canRecord() {
  return typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
}
const noop = () => () => {};

type Phase = "idle" | "starting" | "recording" | "sending";

type Reply = Record<string, unknown>;

export function VoiceButton({
  onText,
  onBody,
  onError,
  onBusy,
  disabled,
  label = "Speak it",
  endpoint = "/api/speech",
  sendingLabel = "Saaras is writing it down…",
  className,
  iconOnly = false,
}: {
  onText?: (text: string, language: string | null) => void;
  onBody?: (body: Reply) => void; // the route's reply, for routes that return more than text
  onError: (message: string | null, body?: Reply) => void; // body: a failed reply, e.g. with what was heard
  onBusy?: (busy: boolean) => void; // recording or transcribing: the form should hold still
  disabled?: boolean;
  label?: string;
  endpoint?: string;
  sendingLabel?: string;
  className?: string;
  iconOnly?: boolean; // show only the mic; the label stays for screen readers
}) {
  const supported = useSyncExternalStore(noop, canRecord, () => false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [left, setLeft] = useState(LIMIT);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const started = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const discard = useRef(false);

  function release() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }

  useEffect(() => {
    onBusy?.(phase !== "idle");
  }, [phase, onBusy]);

  // Let go of the microphone if the page changes mid-recording.
  useEffect(() => () => {
    discard.current = true;
    if (recorder.current?.state === "recording") recorder.current.stop();
    release();
  }, []);

  async function send(blob: Blob) {
    setPhase("sending");
    try {
      const ext = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
      const form = new FormData();
      form.append("audio", blob, `note.${ext}`);
      const res = await fetch(endpoint, { method: "POST", body: form });
      const body = (await res.json().catch(() => null)) as Reply | null;
      const fallback = "Couldn't turn that into text just now. Try again, or type it.";
      if (!res.ok || !body) {
        onError(typeof body?.error === "string" ? body.error : fallback, body ?? undefined);
      } else if (onBody) {
        onBody(body);
      } else if (typeof body.text === "string") {
        onText?.(body.text, typeof body.language === "string" ? body.language : null);
      } else {
        onError(fallback);
      }
    } catch {
      onError("Couldn't reach Kharcha. Check your connection and try again.");
    } finally {
      setPhase("idle");
    }
  }

  async function start() {
    if (phase !== "idle" || disabled) return;
    onError(null);
    setPhase("starting");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      stream.current = media;
      const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(media, mimeType ? { mimeType } : undefined);
      recorder.current = rec;
      chunks.current = [];
      discard.current = false;
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        const seconds = (Date.now() - started.current) / 1000;
        release();
        if (discard.current) return setPhase("idle");
        if (seconds < MIN_SECONDS) {
          setPhase("idle");
          return onError("That was too short to hear. Tap the mic, say your note, then tap Done.");
        }
        send(new Blob(chunks.current, { type: rec.mimeType || mimeType || "audio/webm" }));
      };
      rec.start();
      started.current = Date.now();
      setLeft(LIMIT);
      setPhase("recording");
      timer.current = setInterval(() => {
        const elapsed = (Date.now() - started.current) / 1000;
        setLeft(Math.max(0, Math.ceil(LIMIT - elapsed)));
        if (elapsed >= STOP_AT && rec.state === "recording") rec.stop();
      }, 200);
    } catch (e) {
      release();
      setPhase("idle");
      const name = (e as DOMException)?.name;
      onError(
        name === "NotAllowedError" || name === "SecurityError"
          ? "Microphone access is off for this site. Allow it in your browser settings, or type instead."
          : name === "NotFoundError"
            ? "No microphone found on this device. Type your note instead."
            : "Couldn't start the microphone. Type your note instead.",
      );
    }
  }

  function stop(keep: boolean) {
    discard.current = !keep;
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  if (!supported) return null;

  if (phase === "recording") {
    const pct = (left / LIMIT) * 100;
    return (
      <div className="flex flex-col gap-2 rounded-[14px] border-2 border-plum bg-blush/40 p-3" role="group" aria-label="Recording">
        <div className="flex items-center gap-2.5">
          <span className="relative flex size-3 flex-none" aria-hidden="true">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-danger opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-3 rounded-full bg-danger" />
          </span>
          <span className="flex-1 text-[16px] font-extrabold text-plum">Listening…</span>
          <span className={`text-[15px] font-bold tabular-nums ${left <= 5 ? "text-danger" : "text-muted-ink"}`} aria-live={left <= 5 ? "polite" : "off"}>
            {left}s left
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-sand" aria-hidden="true">
          <div className={`h-full rounded-full transition-[width] duration-200 ease-linear ${left <= 5 ? "bg-danger" : "bg-plum"}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button type="button" onClick={() => stop(true)} className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] bg-plum px-4 text-[17px] font-extrabold text-white hover:bg-plum-deep">
            <Square className="size-4 fill-current" aria-hidden="true" /> Done
          </button>
          <button type="button" onClick={() => stop(false)} aria-label="Cancel recording" className="inline-flex size-12 items-center justify-center rounded-[12px] border-2 border-edge bg-white text-ink-soft hover:border-ink">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={start}
      disabled={disabled || phase !== "idle"}
      className={className ?? "inline-flex h-12 items-center justify-center gap-2 rounded-[14px] border-2 border-plum bg-white px-4 text-[16px] font-extrabold text-plum transition hover:bg-blush/40 active:translate-y-px disabled:opacity-60"}
    >
      <Mic className="size-5" aria-hidden="true" />
      {iconOnly ? (
        phase === "sending" ? <span className="size-2 animate-pulse rounded-full bg-plum" aria-label={sendingLabel} /> : <span className="sr-only">{phase === "starting" ? "Starting mic…" : label}</span>
      ) : phase === "starting" ? "Starting mic…" : phase === "sending" ? sendingLabel : label}
    </button>
  );
}
