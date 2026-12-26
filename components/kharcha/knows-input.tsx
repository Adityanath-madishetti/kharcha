"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { saveKnowledge } from "@/app/actions";
import { cardProblem, cleanCard, MAX_TEXT, type Card } from "@/lib/knowledge";
import { CardEditor, fromDraft, toDraft, type Draft } from "./card-editor";
import { btn } from "./ui";

// "Kharcha should know…": write in any language → Sarvam 105B proposes cards →
// the user checks and corrects them → Save. Nothing is stored before Save.

const EXAMPLES = ["Rent is ₹8,000 on the 5th", "మార్చి లోపు గోవా ట్రిప్ కోసం 20 వేలు దాచాలి", "Keep eating out under ₹2,000", "Salary comes on the 1st"];

export function KnowsInput({ today, first }: { today: string; first: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [asked, setAsked] = useState(""); // the note the cards came from
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<(string | null)[]>([]);
  const [saving, startSave] = useTransition();

  async function read() {
    const note = text.trim();
    if (!note || reading) return;
    setReading(true);
    setError(null);
    setDrafts(null);
    try {
      const res = await fetch("/api/knowledge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: note }) });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "Kharcha couldn't read that just now. Try again in a moment.");
      const cards = (body?.cards ?? []) as Card[];
      setAsked(note);
      setProblems([]);
      if (!cards.length) {
        setError("Kharcha didn't find a payment, goal, spending cap or anything to keep in mind there. Try saying it another way.");
        return;
      }
      setDrafts(cards.map(toDraft));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReading(false);
    }
  }

  function save() {
    if (!drafts?.length) return;
    const cards = drafts.map(fromDraft);
    const found = cards.map((c) => {
      const clean = cleanCard(c);
      return clean ? cardProblem(clean, today) : "Check this card.";
    });
    setProblems(found);
    if (found.some(Boolean)) return;
    startSave(async () => {
      const res = await saveKnowledge(cards, asked);
      if (!res.ok) return setError(res.error);
      setDrafts(null);
      setText("");
      setAsked("");
      setError(null);
      router.refresh();
    });
  }

  if (drafts) {
    return (
      <section aria-label="Check what Kharcha understood" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[19px] leading-tight font-extrabold text-plum">Is this right?</h2>
          <p className="text-[15px] leading-snug text-muted-ink">
            From <q className="font-semibold text-ink">{asked}</q>. Fix anything that&apos;s off, then save.
          </p>
        </div>
        {drafts.map((d, i) => (
          <CardEditor
            key={i}
            value={d}
            today={today}
            problem={problems[i]}
            onChange={(next) => setDrafts(drafts.map((x, j) => (j === i ? next : x)))}
            onRemove={() => {
              const rest = drafts.filter((_, j) => j !== i);
              setProblems(problems.filter((_, j) => j !== i));
              setDrafts(rest.length ? rest : null);
            }}
          />
        ))}
        {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
        <div className="grid grid-cols-[1fr_auto] gap-2.5">
          <button type="button" onClick={save} disabled={saving} className={btn.primary}>
            {saving ? "Saving…" : drafts.length === 1 ? "Looks right — save" : `Save all ${drafts.length}`}
          </button>
          <button type="button" onClick={() => { setDrafts(null); setError(null); }} disabled={saving} className={btn.outline}>
            Cancel
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Tell Kharcha" className="flex flex-col gap-2.5 rounded-[20px] border-2 border-ink bg-white p-3.5 shadow-khata">
      <label htmlFor="knows-text" className="text-[19px] leading-tight font-extrabold text-plum">
        Kharcha should know…
      </label>
      <p id="knows-hint" className="text-[14px] leading-snug text-muted-ink">
        {first
          ? "Rent, EMIs, a goal you're saving for, a spending cap. Write it your way, in any language."
          : "Anything else? Write it your way, in any language."}
      </p>
      <textarea
        id="knows-text"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) read();
        }}
        maxLength={MAX_TEXT}
        rows={3}
        aria-describedby="knows-hint"
        placeholder="Rent is ₹8,000 on the 5th"
        disabled={reading}
        className="w-full resize-none rounded-[14px] border-2 border-ink bg-cream px-3.5 py-3 text-[17px] leading-snug font-medium text-ink outline-none placeholder:text-pale focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-70"
      />
      {first && !text && (
        <div className="flex flex-wrap gap-1.5" aria-label="Examples">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setText(ex)}
              className="min-h-9 rounded-full border-[1.5px] border-edge bg-cream px-3 text-left text-[14px] font-semibold text-ink-soft hover:border-ink"
            >
              {ex}
            </button>
          ))}
        </div>
      )}
      <span className={`-mt-1 self-end text-[12px] font-semibold ${text.length >= MAX_TEXT ? "text-danger" : "text-faint-ink"}`} aria-live="polite">
        {text.length > MAX_TEXT - 100 ? `${text.length}/${MAX_TEXT}` : ""}
      </span>
      {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
      <button type="button" onClick={read} disabled={reading || !text.trim()} className={btn.primary}>
        <Sparkles className="size-5" aria-hidden="true" />
        {reading ? "Reading…" : "Tell Kharcha"}
      </button>
      {reading && (
        <p role="status" className="text-center text-[14px] text-muted-ink">
          Sarvam 105B is reading your note. This takes a few seconds.
        </p>
      )}
    </section>
  );
}
