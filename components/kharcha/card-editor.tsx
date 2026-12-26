"use client";

import { useId } from "react";
import { HelpCircle, X } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { KIND_LABEL, KINDS, previewPerMonth, type Card, type Kind } from "@/lib/knowledge";
import { cn } from "@/lib/utils";
import { inr } from "./ui";

// One editable card: a proposal from Sarvam 105B on its way to being saved, or
// a saved fact being changed. Every field the model filled in is shown and can
// be corrected; nothing is saved until the user presses Save.

export type Draft = {
  kind: Kind;
  label: string;
  amount: string;
  repeats: "monthly" | "once";
  due_day: string;
  date: string;
  category: string;
  unsure: string | null;
  shortLabel?: string; // the name before switching to "keep in mind", restored on switching back
};

export function toDraft(c: Card): Draft {
  return {
    kind: c.kind,
    label: c.label,
    amount: c.amount == null ? "" : String(c.amount),
    repeats: c.kind === "commitment" && c.date ? "once" : "monthly",
    due_day: c.due_day == null ? "" : String(c.due_day),
    date: c.date ?? "",
    category: c.category ?? "",
    unsure: c.unsure,
  };
}

// Back to the shape the server checks (lib/knowledge cleanCard + cardProblem).
export function fromDraft(d: Draft) {
  const amount = d.amount.replace(/[,₹\s]/g, "");
  const once = d.kind === "commitment" && d.repeats === "once";
  return {
    kind: d.kind,
    label: d.label.trim(),
    amount: amount === "" ? null : Number(amount),
    due_day: d.kind === "commitment" && !once && d.due_day ? Number(d.due_day) : null,
    date: d.kind === "goal" || once ? d.date || null : null,
    category: d.category || null,
    unsure: null,
  };
}

const field =
  "h-12 w-full min-w-0 rounded-[12px] border-2 border-ink bg-white px-3 text-base font-semibold text-ink outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal";
const chevron =
  "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2220%22 height=%2220%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%235a464c%22 stroke-width=%222%22><path d=%22M6 9l6 6 6-6%22/></svg>')] bg-[length:20px] bg-[right_10px_center] bg-no-repeat pr-9";
const lbl = "text-[13px] font-extrabold text-plum";

const AMOUNT_LABEL: Record<Kind, string> = {
  commitment: "Amount",
  goal: "Amount to save",
  target: "Most in a month",
  context: "",
};

export function CardEditor({
  value,
  onChange,
  onRemove,
  today,
  problem,
}: {
  value: Draft;
  onChange: (d: Draft) => void;
  onRemove?: () => void;
  today: string;
  problem?: string | null;
}) {
  const id = useId();
  const set = (patch: Partial<Draft>) => onChange({ ...value, ...patch, unsure: patch.unsure ?? value.unsure });
  const amountNum = Number(value.amount.replace(/[,₹\s]/g, ""));
  const preview = value.kind === "goal" && value.amount ? previewPerMonth(Number.isFinite(amountNum) ? amountNum : null, value.date || null, today) : null;

  return (
    <div className="flex flex-col gap-3 rounded-[18px] border-2 border-ink bg-white p-3.5 shadow-khata">
      <div className="flex items-start gap-2">
        <div role="radiogroup" aria-label="What kind of thing is this" className="grid flex-1 grid-cols-2 gap-1.5 rounded-[14px] bg-sand p-1">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={value.kind === k}
              onClick={() => set(switchKind(value, k))}
              className={cn(
                "h-10 rounded-[10px] px-2 text-[14px] font-extrabold transition",
                value.kind === k ? "bg-plum text-white" : "text-ink-soft hover:bg-white/60",
              )}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label="Remove this card" className="flex size-10 flex-none items-center justify-center rounded-full text-muted-ink hover:bg-sand">
            <X className="size-5" />
          </button>
        )}
      </div>

      {value.unsure && (
        <p className="flex items-start gap-2 rounded-[12px] bg-notice px-3 py-2 text-[15px] leading-snug font-medium text-notice-ink">
          <HelpCircle className="mt-0.5 size-[18px] flex-none" aria-hidden="true" />
          {value.unsure}
        </p>
      )}

      {value.kind === "context" ? (
        <label className="flex flex-col gap-1">
          <span className={lbl}>What Kharcha should keep in mind</span>
          <textarea
            value={value.label}
            onChange={(e) => set({ label: e.target.value })}
            maxLength={60}
            rows={2}
            className={cn(field, "h-auto py-2 leading-snug")}
          />
        </label>
      ) : (
        <div className="grid grid-cols-[1fr_8.5rem] gap-2">
          <label className="flex min-w-0 flex-col gap-1">
            <span className={lbl}>Name</span>
            <input value={value.label} onChange={(e) => set({ label: e.target.value })} maxLength={60} className={field} />
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className={lbl}>{AMOUNT_LABEL[value.kind]}</span>
            <span className="relative">
              <span aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-base font-extrabold text-plum">₹</span>
              <input
                value={value.amount}
                onChange={(e) => set({ amount: e.target.value })}
                inputMode="decimal"
                placeholder="0"
                className={cn(field, "pl-7 tabular-nums")}
              />
            </span>
          </label>
        </div>
      )}

      {value.kind === "commitment" && (
        <>
          <div role="radiogroup" aria-label="How often" className="grid grid-cols-2 gap-1.5 rounded-[14px] bg-sand p-1">
            {(["monthly", "once"] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={value.repeats === r}
                onClick={() => set({ repeats: r })}
                className={cn(
                  "h-9 rounded-[10px] text-[14px] font-extrabold transition",
                  value.repeats === r ? "bg-white text-plum shadow-[0_0_0_2px_#2a1a1f]" : "text-ink-soft",
                )}
              >
                {r === "monthly" ? "Every month" : "Just once"}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {value.repeats === "monthly" ? (
              <label className="flex min-w-0 flex-col gap-1">
                <span className={lbl}>Due on</span>
                <select value={value.due_day} onChange={(e) => set({ due_day: e.target.value })} className={cn(field, chevron)}>
                  <option value="">Any day</option>
                  {Array.from({ length: 31 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      the {i + 1}
                      {ordinal(i + 1)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="flex min-w-0 flex-col gap-1">
                <span className={lbl}>Date</span>
                <input type="date" value={value.date} onChange={(e) => set({ date: e.target.value })} className={field} />
              </label>
            )}
            <CategorySelect id={`${id}-cat`} value={value.category} onChange={(category) => set({ category })} optional />
          </div>
        </>
      )}

      {value.kind === "goal" && (
        <div className="flex flex-col gap-1.5">
          <label className="flex flex-col gap-1">
            <span className={lbl}>Save by</span>
            <input type="date" value={value.date} min={today} onChange={(e) => set({ date: e.target.value })} className={field} />
          </label>
          <p className="text-[14px] leading-snug text-muted-ink">
            {preview
              ? <>Kharcha will set aside <b className="text-ink">{inr(preview.perMonth)} a month</b> for {preview.months} month{preview.months === 1 ? "" : "s"}.</>
              : "Add a date and Kharcha will work out how much to set aside each month."}
          </p>
        </div>
      )}

      {value.kind === "target" && <CategorySelect id={`${id}-cat`} value={value.category} onChange={(category) => set({ category })} />}

      {problem && <p role="alert" className="text-[15px] font-semibold text-danger">{problem}</p>}
    </div>
  );
}

function CategorySelect({ id, value, onChange, optional }: { id: string; value: string; onChange: (v: string) => void; optional?: boolean }) {
  return (
    <label htmlFor={id} className="flex min-w-0 flex-col gap-1">
      <span className={lbl}>Category</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cn(field, chevron)}>
        <option value="">{optional ? "None" : "Pick one"}</option>
        {CATEGORIES.map((c) => (
          <option key={c.key} value={c.key}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// Switching a card to "keep in mind" keeps its amount and day in the words,
// since a note has no amount field.
function switchKind(d: Draft, kind: Kind): Partial<Draft> {
  if (kind === d.kind) return {};
  if (d.kind === "context") return { kind, label: d.shortLabel ?? d.label, shortLabel: undefined };
  if (kind !== "context") return { kind };
  const bits = [d.label.trim()];
  if (d.amount.trim()) bits.push(`₹${d.amount.trim()}`);
  if (d.kind === "commitment" && d.repeats === "monthly" && d.due_day) bits.push(`on the ${d.due_day}${ordinal(Number(d.due_day))}`);
  if ((d.kind === "goal" || d.repeats === "once") && d.date) bits.push(`by ${d.date}`);
  return { kind, label: bits.filter(Boolean).join(" ").slice(0, 60), shortLabel: d.label };
}

export function ordinal(n: number) {
  if (n % 100 >= 11 && n % 100 <= 13) return "th";
  return ["th", "st", "nd", "rd"][n % 10] ?? "th";
}
