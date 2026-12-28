import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/supabase/server";
import { answerLanguage } from "@/lib/ask";
import { monthBounds } from "@/lib/dates";
import { loadPlanContext } from "@/lib/rehearse-data";
import { cleanChange, MAX_CHANGES, rehearse, type Change } from "@/lib/rehearse";
import { MAX_MESSAGE, MAX_TURNS, runPlanner, type PlannerEvent, type PlannerTurn } from "@/lib/sarvam/planner";
import { overLimit } from "@/lib/usage";

// The Plan tab's chat. Streams one JSON event per line as Sarvam 105B works
// (each tool it calls, the cards from tool results, plan changes, its reply),
// so the user watches it work. Saves nothing: plan changes go back to the
// browser, and only "Save the plan" (app/plan/actions.ts) writes anything.

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await currentUserId())) return NextResponse.json({ error: "Sign in to plan your month." }, { status: 401 });
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Send JSON." }, { status: 415 });
  }
  const body = await req.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.replace(/[ \t]+/g, " ").trim() : "";
  if (!message) return NextResponse.json({ error: "Ask Kharcha something, like “Where did my money go this month?”" }, { status: 400 });
  if (message.length > MAX_MESSAGE) return NextResponse.json({ error: `Keep it under ${MAX_MESSAGE} characters.` }, { status: 400 });
  const spoken = typeof body?.language === "string" ? body.language : null;

  const ctx = await loadPlanContext(typeof body?.month === "string" ? body.month : null);
  const asUsual = rehearse({ today: ctx.today, month: ctx.month, budget: ctx.budget, bills: ctx.bills, knowledge: ctx.knowledge, useCaps: true });
  const cctx = { daysInMonth: monthBounds(ctx.month).daysInMonth, habitIds: asUsual.habits.map((h) => h.id) };
  const changes: Change[] = (Array.isArray(body?.changes) ? body.changes.slice(0, MAX_CHANGES) : [])
    .map((c: unknown) => cleanChange(c, cctx))
    .filter((c: Change | null): c is Change => c != null);
  const turns: PlannerTurn[] = (Array.isArray(body?.turns) ? body.turns : [])
    .filter((t: unknown): t is PlannerTurn => !!t && typeof t === "object" && ["user", "assistant"].includes((t as PlannerTurn).role) && typeof (t as PlannerTurn).content === "string")
    .slice(-MAX_TURNS)
    .map((t: PlannerTurn) => ({ role: t.role, content: t.content.slice(0, 1500) }));

  const limited = await overLimit("plan");
  if (limited) return limited;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: PlannerEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        await runPlanner({ message, lang: answerLanguage(message, spoken), turns, ctx, changes, emit });
      } catch (err) {
        console.error("plan route failed:", err instanceof Error ? err.message : err);
        emit({ type: "error", message: "Something went wrong. Try again." });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
