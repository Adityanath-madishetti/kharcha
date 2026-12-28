"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { monthBounds } from "@/lib/dates";
import { cardProblem, cleanCard } from "@/lib/knowledge";
import { loadPlanContext } from "@/lib/rehearse-data";
import { cleanChange, MAX_CHANGES, planToSave, rehearse, type Change } from "@/lib/rehearse";

export type LockResult = { ok: true; saved: number } | { ok: false; error: string };

// "Lock in the plan": the new changes the user confirmed become Knows-you
// cards (D44): one-offs → dated payments, caps they asked for → caps, habit
// changes → one "Plan for <month>" note. Worked out again here from the
// user's own data, never taken from the browser as is. `kept` are habit
// changes locked in earlier, listed again in the note.
export async function lockInPlan(month: string, input: unknown[], keptInput: unknown[] = []): Promise<LockResult> {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return { ok: false, error: "Your session expired. Sign in again." };
  if (!Array.isArray(input) || !input.length || input.length > MAX_CHANGES) return { ok: false, error: "There's nothing to lock in yet." };

  const ctx = await loadPlanContext(month);
  if (ctx.month !== month) return { ok: false, error: "That month can't be planned any more. Reload the page." };
  const asUsual = rehearse({ today: ctx.today, month, budget: ctx.budget, bills: ctx.bills, knowledge: ctx.knowledge, useCaps: true });
  const cctx = { daysInMonth: monthBounds(month).daysInMonth, habitIds: asUsual.habits.map((h) => h.id) };
  const changes = input.map((c) => cleanChange(c, cctx)).filter((c): c is Change => c != null);
  if (changes.length !== input.length) return { ok: false, error: "One of the changes isn't valid any more. Remove it and try again." };
  const kept = (Array.isArray(keptInput) ? keptInput.slice(0, MAX_CHANGES) : [])
    .map((c) => cleanChange(c, cctx))
    .filter((c): c is Change => c != null && c.type === "habit");

  const plan = rehearse({ today: ctx.today, month, budget: ctx.budget, bills: ctx.bills, knowledge: ctx.knowledge, changes: [...kept, ...changes], useCaps: true });
  const items = planToSave(plan, changes, asUsual.habits, ctx.knowledge, kept);
  const raw = `From your plan for ${plan.monthLabel}`;

  const inserts: Record<string, unknown>[] = [];
  const updates: { id: string; fields: Record<string, unknown> }[] = [];
  for (const it of items) {
    if (it.kind === "note") {
      const existing = ctx.knowledge.find((r) => r.kind === "context" && r.label === it.label);
      if (existing) updates.push({ id: existing.id, fields: { raw_text: `${raw}: ${it.text}` } });
      else inserts.push({ kind: "context", label: it.label, raw_text: `${raw}: ${it.text}`, amount: null, due_day: null, target_date: null, category: null, source: "text" });
      continue;
    }
    const card = cleanCard(it.kind === "commitment" ? { kind: "commitment", label: it.label, amount: it.amount, date: it.date, category: it.category } : { kind: "target", label: it.label, amount: it.amount, category: it.category });
    if (!card) return { ok: false, error: `${it.label} isn't complete.` };
    const problem = cardProblem(card, ctx.today);
    if (problem) return { ok: false, error: `${card.label}: ${problem}` };
    // One cap per category: the one already there is updated.
    const existing = card.kind === "target" ? ctx.knowledge.find((r) => r.kind === "target" && r.category === card.category) : undefined;
    // Its old note ("keep eating out under 3,000") no longer describes it.
    if (existing) updates.push({ id: existing.id, fields: { amount: card.amount, raw_text: `${raw}: at most ₹${card.amount!.toLocaleString("en-IN")} a month` } });
    else
      inserts.push({ kind: card.kind, label: card.label, amount: card.amount, due_day: null, target_date: card.date, category: card.category, raw_text: raw, source: "text" });
  }

  if (inserts.length) {
    const { error } = await supabase.from("knowledge").insert(inserts);
    if (error) {
      console.error("lock in plan failed:", error.message);
      return { ok: false, error: "Couldn't save the plan. Try again." };
    }
  }
  for (const u of updates) {
    const { error } = await supabase.from("knowledge").update(u.fields).eq("id", u.id);
    if (error) {
      console.error("lock in plan update failed:", error.message);
      return { ok: false, error: "Saved part of the plan. Check Knows you and try again." };
    }
  }
  revalidatePath("/", "layout");
  return { ok: true, saved: inserts.length + updates.length };
}
