import { redirect } from "next/navigation";
import { Capture } from "@/components/capture";
import { supabaseServer } from "@/lib/supabase/server";
import { signOut } from "./login/actions";

type SavedReceipt = {
  id: string;
  merchant: string | null;
  receipt_date: string | null;
  total: number;
  source_type: string | null;
  created_at: string;
  line_items: { count: number }[];
};

const inr = (n: number) => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export default async function Home() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/login");

  const { data: receipts } = await supabase
    .from("receipts")
    .select("id, merchant, receipt_date, total, source_type, created_at, line_items(count)")
    .order("created_at", { ascending: false })
    .limit(20)
    .returns<SavedReceipt[]>();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-5 py-8">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight">Kharcha</h1>
          <p className="text-sm text-stone-500">{auth.claims.email as string}</p>
        </div>
        <form action={signOut}>
          <button className="min-h-10 rounded-lg px-3 text-sm text-stone-600 hover:bg-stone-100">
            Sign out
          </button>
        </form>
      </header>

      <Capture />

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Saved</h2>
        {receipts && receipts.length > 0 ? (
          <ul className="flex flex-col divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
            {receipts.map((r) => {
              const count = r.line_items?.[0]?.count ?? 0;
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.merchant || "Unknown shop"}</span>
                    <span className="text-xs text-stone-500">
                      {r.receipt_date ?? new Date(r.created_at).toISOString().slice(0, 10)}
                      {count ? ` · ${count} item${count === 1 ? "" : "s"}` : " · total only"}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{inr(r.total)}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
            Nothing saved yet. Scan a bill above and tap Save.
          </p>
        )}
      </section>
    </main>
  );
}
