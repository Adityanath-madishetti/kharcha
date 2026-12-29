// Live check of the Analysis note: builds sample months, runs lib/analysis.ts,
// has Sarvam 105B word the note in English, then rewrite that in Telugu.
//   npm run try:analysis
import { analyse, noteFacts, type AnalysisInput, type AReceipt } from "../lib/analysis";
import { noteIn, writeNote } from "../lib/sarvam/analysis";
import { buildDemoSeed, DEMO_BUDGET } from "../lib/demo-seed";
import { summarize, type KnowledgeRow } from "../lib/knowledge";

let n = 0;
const bill = (date: string, total: number, o: Partial<AReceipt> = {}): AReceipt => ({
  id: `r${++n}`, date, createdAt: `${date}T10:00:00Z`, total, category: o.category ?? "other",
  merchant: o.merchant ?? null, source: "manual", fromKnowledge: false, items: o.items ?? [],
});
const days = (month: string, count: number, each: number, category: string) =>
  Array.from({ length: count }, (_, i) => bill(`${month}-${String(i + 1).padStart(2, "0")}`, each, { category }));
const tom = (date: string, amt: number, shop: string, q = "1 kg") =>
  bill(date, amt, { merchant: shop, category: "vegetables", items: [{ key: "tomato", name: "Tomato", amount: amt, quantity: q, category: "vegetables" }] });

const scenarios: [string, AnalysisInput][] = [
  ["runs out (dining up)", { today: "2026-12-20", budget: 20000, committed: 0, setAside: 2000, targets: [],
    receipts: [...days("2026-11", 20, 150, "dining"), ...days("2026-11", 20, 200, "groceries"), ...days("2026-12", 20, 500, "dining"), ...days("2026-12", 20, 200, "groceries")] }],
  ["cap passing", { today: "2026-12-14", budget: 60000, committed: 0, setAside: 0, targets: [{ id: "t", label: "Eat out less", category: "dining", amount: 4000 }],
    receipts: [...days("2026-12", 14, 250, "dining")] }],
  ["paid more than usual", { today: "2026-12-20", budget: 60000, committed: 0, setAside: 0, targets: [],
    receipts: [tom("2026-11-02", 36, "Rythu Bazaar"), tom("2026-11-09", 36, "Rythu Bazaar"), tom("2026-11-16", 36, "Rythu Bazaar"),
      tom("2026-12-03", 116, "Ratnadeep", "2 kg"), tom("2026-12-10", 116, "Ratnadeep", "2 kg"), tom("2026-12-17", 58, "Ratnadeep")] }],
  ["good month", { today: "2026-12-20", budget: 30000, committed: 0, setAside: 0, targets: [],
    receipts: [...days("2026-11", 20, 300, "dining"), ...days("2026-12", 20, 280, "dining")] }],
];

// The demo account itself, as a judge sees it on Dec 28 (and November, finished).
function demoInput(today: string, closedAt?: string): AnalysisInput {
  const seed = buildDemoSeed(closedAt ?? today);
  const k = summarize(seed.knowledge as unknown as KnowledgeRow[], today);
  return {
    today, budget: DEMO_BUDGET, committed: closedAt ? 0 : k.committed, setAside: k.setAside, goalLabel: "Goa trip", closed: !!closedAt,
    targets: seed.knowledge.filter((x) => x.kind === "target").map((x) => ({ id: x.id, label: x.label, category: x.category!, amount: x.amount! })),
    receipts: seed.receipts.map((x) => ({
      id: x.id, date: x.receipt_date, createdAt: x.created_at, total: x.total, category: x.category, merchant: x.merchant_en,
      source: x.source, fromKnowledge: !!x.raw?.from_knowledge,
      items: x.items.map((i) => ({ key: i.normalized_name, name: i.description_en, amount: i.amount, quantity: i.quantity, category: i.category })),
    })),
  };
}
scenarios.unshift(["demo account, Dec 28", demoInput("2026-12-28")], ["demo account, November finished", demoInput("2026-11-30", "2026-12-28")]);

async function main() {
for (const [name, input] of scenarios) {
  const f = analyse(input);
  console.log(`\n=== ${name} — driver: ${f.driver?.kind ?? "none"}`);
  for (const l of noteFacts(f)) console.log("  fact:", l);
  let t0 = Date.now();
  const note = await writeNote(f, "en-IN");
  console.log(`  [en-IN] ${note.fromModel ? "105B" : note.quiet ? "quiet" : "FALLBACK"} ${Date.now() - t0}ms: ${note.text}`);
  if (note.quiet) continue;
  t0 = Date.now();
  const te = await noteIn(note.text, "te-IN");
  console.log(`  [te-IN] ${te ? "105B" : "REJECTED (English only)"} ${Date.now() - t0}ms: ${te ?? ""}`);
}
}
main();
