"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Trash2 } from "lucide-react";
import { deleteKnowledge, markPaid, unmarkPaid, updateKnowledge } from "@/app/actions";
import { categoryColor, categoryLabel } from "@/lib/categories";
import { cardProblem, cleanCard, type CommitmentStatus, type GoalPlan, type KnowledgeRow } from "@/lib/knowledge";
import { CardEditor, fromDraft, ordinal, toDraft, type Draft } from "./card-editor";
import { btn, inr } from "./ui";

// One saved fact on the Knows tab, with its own edit, delete and (for
// payments) mark-paid controls.

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...opts }).format(new Date(`${iso}T00:00:00Z`));
const dayMonth = (iso: string) => fmt(iso, { day: "numeric", month: "short" });
const dayMonthYear = (iso: string) => fmt(iso, { day: "numeric", month: "short", year: "numeric" });

export function KnowledgeItem({
  row,
  status,
  goal,
  spent,
  today,
}: {
  row: KnowledgeRow;
  status?: CommitmentStatus | null;
  goal?: GoalPlan | null;
  spent?: number;
  today: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) return setError(res.error ?? "Something went wrong. Try again.");
      after?.();
      router.refresh();
    });

  if (editing) {
    return (
      <div className="flex flex-col gap-2.5 py-2">
        <CardEditor value={editing} onChange={setEditing} today={today} problem={problem} />
        {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
        <div className="grid grid-cols-[1fr_auto] gap-2.5">
          <button
            type="button"
            disabled={pending}
            className={btn.primary}
            onClick={() => {
              const card = fromDraft(editing);
              const clean = cleanCard(card);
              const p = clean ? cardProblem(clean, today) : "Check this card.";
              setProblem(p);
              if (p) return;
              run(() => updateKnowledge(row.id, card), () => setEditing(null));
            }}
          >
            {pending ? "Saving…" : "Save changes"}
          </button>
          <button type="button" disabled={pending} className={btn.outline} onClick={() => { setEditing(null); setError(null); setProblem(null); }}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const amount = row.amount == null ? null : Number(row.amount);

  return (
    <div className="flex flex-col gap-2 border-b-2 border-dashed border-line py-3 last:border-b-0">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-[17px] leading-tight font-extrabold break-words">{row.label}</span>
          <Detail row={row} status={status} goal={goal} spent={spent} />
          {row.raw_text && row.raw_text !== row.label && (
            <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-faint-ink" lang="">
              {row.raw_text.startsWith("From your plan") ? row.raw_text : <>From your note: “{row.raw_text}”</>}
            </span>
          )}
        </div>
        {amount != null && row.kind !== "context" && (
          <span className={`text-[17px] font-extrabold tabular-nums ${status?.paid ? "text-faint-ink line-through decoration-2" : ""}`}>{inr(amount)}</span>
        )}
      </div>

      {row.kind === "target" && amount != null && spent != null && <CapBar spent={spent} cap={amount} category={row.category} />}

      {paying && status ? (
        <div className="flex flex-col gap-2 rounded-[14px] bg-sand p-2.5">
          <span className="text-[14px] font-semibold text-ink-soft">Paid {row.label} for this month?</span>
          <button type="button" disabled={pending} className={`${btn.primary} h-12 text-base`} onClick={() => run(() => markPaid(row.id, true), () => setPaying(false))}>
            Yes — add {inr(status.amount)} to my khata
          </button>
          <button type="button" disabled={pending} className={`${btn.outline} h-12 text-base`} onClick={() => run(() => markPaid(row.id, false), () => setPaying(false))}>
            Yes, it&apos;s already in my khata
          </button>
          <button type="button" disabled={pending} className={btn.link} onClick={() => setPaying(false)}>
            Not yet
          </button>
        </div>
      ) : confirmDelete ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[14px] bg-sand p-2.5">
          <span className="flex-1 text-[14px] font-semibold text-ink-soft">Forget “{row.label}”?</span>
          <button type="button" disabled={pending} className="h-10 rounded-[12px] border-2 border-danger px-3 text-[15px] font-extrabold text-danger" onClick={() => run(() => deleteKnowledge(row.id))}>
            Forget it
          </button>
          <button type="button" disabled={pending} className="h-10 rounded-[12px] border-2 border-ink px-3 text-[15px] font-bold" onClick={() => setConfirmDelete(false)}>
            Keep
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {status?.counts && (
            <button type="button" onClick={() => setPaying(true)} className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-plum px-3.5 text-[15px] font-extrabold text-white hover:bg-plum-deep">
              <Check className="size-4" aria-hidden="true" /> Mark paid
            </button>
          )}
          {status?.paid && (
            <button type="button" disabled={pending} onClick={() => run(() => unmarkPaid(row.id))} className="inline-flex h-10 items-center rounded-[12px] border-2 border-ink px-3 text-[14px] font-bold">
              Mark not paid
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditing(toDraft({ kind: row.kind, label: row.label ?? "", amount, due_day: row.due_day, date: row.target_date, category: (row.category as never) ?? null, unsure: null }))}
            className="inline-flex h-10 items-center gap-1.5 rounded-[12px] px-2.5 text-[14px] font-bold text-plum hover:bg-blush/40"
          >
            <Pencil className="size-4" aria-hidden="true" /> Edit
          </button>
          <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex h-10 items-center gap-1.5 rounded-[12px] px-2.5 text-[14px] font-bold text-muted-ink hover:bg-sand">
            <Trash2 className="size-4" aria-hidden="true" /> Forget
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
    </div>
  );
}

function Detail({ row, status, goal, spent }: { row: KnowledgeRow; status?: CommitmentStatus | null; goal?: GoalPlan | null; spent?: number }) {
  const cls = "text-[14px] leading-snug font-medium text-muted-ink";
  if (row.kind === "commitment" && status) {
    const every = status.monthly ? (row.due_day ? `Every month on the ${row.due_day}${ordinal(row.due_day)}` : "Every month") : "Once";
    let when: React.ReactNode = null;
    if (status.paid) when = <span className="font-bold text-leaf">Paid this month{status.nextDate ? ` · next ${dayMonth(status.nextDate)}` : ""}</span>;
    else if (status.overdue && status.dueDate) when = <span className="font-bold text-danger">Was due {dayMonth(status.dueDate)} · paid?</span>;
    else if (status.counts) when = <span className="font-bold text-marigold-ink">Still to pay{status.dueDate ? ` · due ${dayMonth(status.dueDate)}` : " this month"}</span>;
    else if (status.nextDate) when = <>Next on {dayMonth(status.nextDate)}</>;
    else when = <>Done</>;
    return (
      <span className={cls}>
        {status.monthly ? every : `${every}${row.target_date ? `, ${dayMonthYear(row.target_date)}` : ""}`} · {when}
      </span>
    );
  }
  if (row.kind === "goal" && goal) {
    if (!goal.date) return <span className={cls}>No date yet. Add one to plan the monthly set-aside.</span>;
    if (!goal.counts) return <span className={cls}>Goal date {dayMonthYear(goal.date)} has passed</span>;
    return (
      <span className={cls}>
        By {dayMonthYear(goal.date)} · <b className="text-teal">setting aside {inr(goal.perMonth)} a month</b>
      </span>
    );
  }
  if (row.kind === "target") {
    return <span className={cls}>{categoryLabel(row.category)} · {inr(Math.round(spent ?? 0))} spent this month</span>;
  }
  return null;
}

function CapBar({ spent, cap, category }: { spent: number; cap: number; category: string | null }) {
  const pct = Math.min(100, (spent / cap) * 100);
  const over = spent > cap;
  return (
    <div className="flex flex-col gap-1">
      <div className="h-3 overflow-hidden rounded-full bg-sand" role="img" aria-label={`${inr(Math.round(spent))} of ${inr(cap)} spent`}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: over ? "#b3261e" : categoryColor(category) }} />
      </div>
      <span className={`text-[13px] font-semibold ${over ? "text-danger" : "text-muted-ink"}`}>
        {over ? `${inr(Math.round(spent - cap))} over your cap` : `${inr(Math.round(cap - spent))} left under your cap`}
      </span>
    </div>
  );
}
