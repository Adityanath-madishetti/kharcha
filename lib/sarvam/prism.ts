import "server-only";
import { safeErrorMessage, sarvam } from "./client";

// Sarvam Prism (`sarvam-prism`, the decisions API at /v2/systemone) answers
// typed questions with a probability and writes no text, so it cannot put a
// made-up figure in front of the user. The planner asks it one yes/no per
// habit: "could this household cut it back without real hardship (a want, not
// a need)?" Code then ranks cuts by that probability × what the habit costs
// this month. Tested live Dec 28: Swiggy 0.94, chai 0.93, movies 0.97, auto
// 0.47, kirana 0.04, vegetables 0.08, medicine 0.13 (≈0.4 s).

export const PRISM_MODEL = "sarvam-prism";

export type WantInput = { id: string; label: string; category: string; amount: number; perWeek: number };

export async function wantScores(habits: WantInput[]): Promise<Map<string, number> | null> {
  if (!habits.length) return new Map();
  try {
    const res = await sarvam().decisions.create(
      {
        model: PRISM_MODEL,
        state: {
          household: "an ordinary Indian household trying to save money this month",
          spending: Object.fromEntries(
            habits.map((h) => [h.id, { description: `${h.label}, about ₹${h.amount} each time, about ${h.perWeek} times a week`, category: h.category }]),
          ),
        },
        questions: Object.fromEntries(
          habits.map((h) => [
            h.id,
            {
              type: "noul" as const,
              instructions: `About the spending "${h.id}": could this household cut it back this month without real hardship, because it is a want rather than a need? Yes if it is a want.`,
            },
          ]),
        ),
      },
      { timeoutInSeconds: 15, maxRetries: 1 },
    );
    const out = new Map<string, number>();
    for (const h of habits) {
      const a = (res.answers as Record<string, { noul?: number } | undefined>)[h.id];
      if (typeof a?.noul === "number" && a.noul >= 0 && a.noul <= 1) out.set(h.id, a.noul);
    }
    return out;
  } catch (err) {
    console.error("prism failed:", safeErrorMessage(err));
    return null;
  }
}
