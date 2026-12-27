import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDemoSeed, withFreshIds } from "./demo-seed";

// Replaces the signed-in account's data with the demo seed. Runs as that user
// (RLS: own rows only), so it can never touch anyone else's data. Used by the
// seed script for the demo account, and by demo mode for each new guest. Every
// copy gets its own ids, so any number of guests can be seeded on one day.
export async function applyDemoSeed(supabase: SupabaseClient, today: string) {
  const seed = withFreshIds(buildDemoSeed(today), () => crypto.randomUUID());
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("not signed in");

  // Wipe: line items go with their receipts (on delete cascade).
  for (const table of ["receipts", "knowledge", "budgets"] as const) {
    const { error } = await supabase.from(table).delete().eq("user_id", auth.user.id);
    if (error) throw new Error(`clear ${table}: ${error.message}`);
  }

  const must = (what: string, error: { message: string } | null) => {
    if (error) throw new Error(`${what}: ${error.message}`);
  };
  must("budgets", (await supabase.from("budgets").insert(seed.budgets)).error);
  must("knowledge", (await supabase.from("knowledge").insert(seed.knowledge)).error);
  must(
    "receipts",
    (await supabase.from("receipts").insert(seed.receipts.map(({ items, ...r }) => (void items, r)))).error,
  );
  const lines = seed.receipts.flatMap((r) => r.items.map((i) => ({ ...i, receipt_id: r.id })));
  for (let i = 0; i < lines.length; i += 500) must("line items", (await supabase.from("line_items").insert(lines.slice(i, i + 500))).error);
  return { receipts: seed.receipts.length, lines: lines.length, knowledge: seed.knowledge.length };
}

// Removes the signed-in account's data. Used when a guest leaves, so sample
// copies don't pile up in the database.
export async function clearOwnData(supabase: SupabaseClient, userId: string) {
  for (const table of ["receipts", "knowledge", "budgets"] as const) {
    await supabase.from(table).delete().eq("user_id", userId);
  }
}
