"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Bone } from "@/components/kharcha/skeleton";

// The note under the pace headline. The page passes the plain sentence; this
// asks the server for Sarvam 105B's wording and swaps it in when it arrives.
// If that fails, the plain sentence stays: same facts, plainer words.

type Note = { text: string; fromModel: boolean; lang: string; also?: { text: string; lang: string } | null };

export function AnalysisNote({ fallback, ask, month = "this" }: { fallback: string; ask: boolean; month?: "this" | "last" }) {
  const [note, setNote] = useState<Note | null>(ask ? null : { text: fallback, fromModel: false, lang: "en-IN" });

  useEffect(() => {
    if (!ask) return;
    const ctl = new AbortController();
    fetch("/api/analysis/note", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ month }), signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((n: Note) => setNote(n.text ? n : { text: fallback, fromModel: false, lang: "en-IN" }))
      .catch((e) => {
        if (!ctl.signal.aborted) setNote({ text: fallback, fromModel: false, lang: "en-IN" });
        void e;
      });
    return () => ctl.abort();
  }, [ask, fallback, month]);

  return (
    <div className="flex flex-col gap-1.5" aria-live="polite">
      {note ? (
        <>
          <p lang={note.lang} className="text-base leading-normal font-medium text-ink">{note.text}</p>
          {note.also && (
            <p lang={note.also.lang.slice(0, 2)} className="border-t-[1.5px] border-dashed border-line pt-1.5 text-base leading-normal font-medium text-ink-soft">
              {note.also.text}
            </p>
          )}
          {note.fromModel && (
            <span className="flex items-center gap-1.5 text-xs text-faint-ink">
              <Sparkles className="size-3" aria-hidden="true" />
              Sarvam 105B wrote the words. Figures are from your bills.
            </span>
          )}
        </>
      ) : (
        <div role="status" aria-label="Writing a note" className="flex flex-col gap-2 py-0.5">
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-4/5" />
        </div>
      )}
    </div>
  );
}
