// Fills an account with the demo seed (lib/demo-seed.ts), replacing its data.
// Signs in as that account, so RLS keeps every write inside it.
//   DEMO_EMAIL=… DEMO_PASSWORD=… npm run seed:demo
import { createClient } from "@supabase/supabase-js";
import { applyDemoSeed } from "../lib/demo-apply";
import { todayIST } from "../lib/dates";

async function main() {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password) throw new Error("Set DEMO_EMAIL and DEMO_PASSWORD.");
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign in: ${error.message}`);
  const today = process.env.TODAY ?? todayIST();
  const out = await applyDemoSeed(supabase, today);
  console.log(`Seeded ${email.replace(/(.).*@/, "$1…@")} for ${today}:`, out);
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
