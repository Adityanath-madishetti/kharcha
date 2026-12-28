"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { saveKnowledge } from "@/app/actions";
import { cardProblem, cleanCard, MAX_TEXT, type Card } from "@/lib/knowledge";
import { CardEditor, fromDraft, toDraft, type Draft } from "./card-editor";
import { btn } from "./ui";
import { T, useLang } from "./lang";
import { withMine } from "@/lib/i18n/examples";
import { languageName, VoiceButton } from "./voice-button";

// "Kharcha should know…": write or speak (Saaras) in any language → Sarvam 105B proposes cards →
// the user checks and corrects them → Save. Nothing is stored before Save.

const EXAMPLES = ["Rent is ₹8,000 on the 5th", "మార్చి లోపు గోవా ట్రిప్ కోసం 20 వేలు దాచాలి", "Keep eating out under ₹2,000", "Salary comes on the 1st"];

export function KnowsInput({ today, first }: { today: string; first: boolean }) {
  const examples = withMine(EXAMPLES, EXAMPLES[0], useLang(), 4);
  const router = useRouter();
  const [text, setText] = useState("");
  const [asked, setAsked] = useState(""); // the note the cards came from
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<(string | null)[]>([]);
  const [saving, startSave] = useTransition();
  const [heard, setHeard] = useState<string | null>(null); // "Heard in Telugu" after a voice note
  const [listening, setListening] = useState(false); // recording or transcribing
  const box = useRef<HTMLTextAreaElement>(null);

  function addSpoken(spoken: string, language: string | null) {
    setText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken).slice(0, MAX_TEXT));
    const name = languageName(language);
    setHeard(name ? `Heard in ${name}. Check it, then tap Tell Kharcha.` : "Check what Kharcha heard, then tap Tell Kharcha.");
    setError(null);
    box.current?.focus();
  }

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
      setHeard(null);
      setAsked("");
      setError(null);
      router.refresh();
    });
  }

  if (drafts) {
    return (
      <section aria-label="Check what Kharcha understood" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[19px] leading-tight font-extrabold text-plum"><T>Is this right?</T></h2>
          <p className="text-[15px] leading-snug text-muted-ink">
            From <q className="font-semibold text-ink">{asked.replace(/[\s.।]+$/, "")}</q>. Fix anything that&apos;s off, then save.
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
        <T>Kharcha should know…</T>
      </label>
      <p id="knows-hint" className="text-[14px] leading-snug text-muted-ink">
        {first
          ? "Rent, EMIs, a goal you're saving for, a spending cap. Write it or say it your way, in any language."
          : "Anything else? Write it or say it, in any language."}
      </p>
      <textarea
        id="knows-text"
        ref={box}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError(null);
          if (heard) setHeard(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) read();
        }}
        maxLength={MAX_TEXT}
        rows={3}
        aria-describedby="knows-hint"
        placeholder="Rent is ₹8,000 on the 5th"
        disabled={reading || listening}
        className="w-full resize-none rounded-[14px] border-2 border-ink bg-cream px-3.5 py-3 text-[17px] leading-snug font-medium text-ink outline-none placeholder:text-pale focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-70"
      />
      {first && !text && !listening && (
        <div className="flex flex-wrap gap-1.5" aria-label="Examples">
          {examples.map((ex) => (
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
      {heard && !error && <p role="status" className="text-[14px] font-semibold text-mint-ink">{heard}</p>}
      {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
      <VoiceButton onText={addSpoken} onError={setError} onBusy={setListening} disabled={reading} label={text.trim() ? "Say more" : "Say it instead"} />
      <button type="button" onClick={read} disabled={reading || listening || !text.trim()} className={btn.primary}>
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
