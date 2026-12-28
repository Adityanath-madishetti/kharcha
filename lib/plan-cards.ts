// What the Plan assistant shows under a reply: one card per tool result. Built
// on the server from tool results (never from the model's words) and drawn by
// components/kharcha/plan-cards.tsx.

export type PlanCard =
  | { kind: "bills"; title: string; count: number; total: number; itemsOnly: boolean; bills: { id: string; date: string; shop: string | null; total: number; items: string | null }[]; more: number; search: string | null }
  | { kind: "summary"; by: string; from: string | null; to: string | null; total: number; groups: { name: string; amount: number; times: number }[] }
  | { kind: "prices"; item: string; purchases: { date: string; shop: string | null; bill_id: string; item: string; quantity: string | null; paid: number; per_unit: number | null; unit: string | null }[]; shops: { shop: string; usual_price_per_unit: number; unit: string; times: number }[] }
  | { kind: "check"; bill: { id: string; date: string; shop: string | null; total: number; lines: number }; findings: { warn: boolean; text: string }[] }
  | { kind: "web"; question: string; sources: { url: string; title: string; snippet: string; date: string | null }[]; seconds: number }
  | { kind: "cuts"; month: string; items: { habit: string; label: string; amount: number; visits: number; want: number }[] }
  | { kind: "compare"; month: string; rows: { name: string; planned: number; left: number | null; runOut: string | null }[] };
