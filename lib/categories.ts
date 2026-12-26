// The fixed category list (D26). Keys are stored in the database (a check
// constraint enforces them); labels and colours are for display only.

export const CATEGORIES = [
  { key: "groceries", label: "Groceries", hint: "rice, dal, oil, atta, spices, kirana goods", color: "#9e1b4f" },
  { key: "vegetables", label: "Vegetables & fruit", hint: "vegetables, fruit, greens", color: "#2e9e4b" },
  { key: "dining", label: "Dining & delivery", hint: "restaurants, tea stalls, Swiggy, Zomato", color: "#e8890c" },
  { key: "transport", label: "Transport", hint: "auto, cab, bus, metro, train, parking", color: "#1fa39a" },
  { key: "fuel", label: "Fuel", hint: "petrol, diesel, CNG", color: "#c8500a" },
  { key: "bills", label: "Bills & utilities", hint: "electricity, water, gas cylinder, phone, internet, DTH", color: "#3b3f8f" },
  { key: "rent", label: "Rent", hint: "house rent, PG, hostel", color: "#6e0f35" },
  { key: "shopping", label: "Shopping", hint: "clothes, electronics, household items, toiletries", color: "#b32a62" },
  { key: "health", label: "Health", hint: "medicines, doctor, tests", color: "#2e7d32" },
  { key: "education", label: "Education", hint: "fees, books, stationery, courses", color: "#8a4b00" },
  { key: "entertainment", label: "Entertainment", hint: "movies, events, subscriptions, games", color: "#e3a21a" },
  { key: "other", label: "Other", hint: "anything else", color: "#a8939a" },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];

export const CATEGORY_KEYS = CATEGORIES.map((c) => c.key) as CategoryKey[];

const BY_KEY = new Map(CATEGORIES.map((c) => [c.key as string, c]));

export const isCategory = (v: unknown): v is CategoryKey => typeof v === "string" && BY_KEY.has(v);
export const categoryLabel = (k: string | null | undefined) => (k && BY_KEY.get(k)?.label) || "Other";
export const categoryColor = (k: string | null | undefined) => (k && BY_KEY.get(k)?.color) || "#a8939a";

// The category a bill counts under: the one with the most spend among its
// items, else the bill-level choice, else "other".
export function mainCategory(items: { category?: string | null; amount?: number | null }[], fallback?: string | null) {
  const sums = new Map<string, number>();
  for (const i of items) {
    if (!isCategory(i.category)) continue;
    sums.set(i.category, (sums.get(i.category) ?? 0) + (Number(i.amount) || 0));
  }
  let best: string | null = null;
  let bestSum = -1;
  for (const [k, v] of sums) if (v > bestSum) [best, bestSum] = [k, v];
  return (best ?? (isCategory(fallback) ? fallback : "other")) as CategoryKey;
}

// Splits each bill's total across categories: each item's amount goes to its
// category, and whatever the items don't cover (tax, an unread line) goes to
// the bill's main category. So the parts always add up to what was spent.
export function spendByCategory(
  receipts: { total: number; category: string | null; line_items: { amount: number | null; category: string | null }[] }[],
) {
  const sums = new Map<CategoryKey, number>();
  const add = (k: CategoryKey, v: number) => sums.set(k, Math.round(((sums.get(k) ?? 0) + v) * 100) / 100);
  for (const r of receipts) {
    const total = Number(r.total) || 0;
    const main = mainCategory(r.line_items, r.category);
    let covered = 0;
    for (const i of r.line_items) {
      const amt = Number(i.amount) || 0;
      if (amt <= 0) continue;
      add(isCategory(i.category) ? i.category : main, amt);
      covered += amt;
    }
    const rest = Math.round((total - covered) * 100) / 100;
    if (rest > 0) add(main, rest);
    // Items worth more than the bill (a discount): take the excess back from the main category.
    if (rest < 0) add(main, rest);
  }
  return [...sums.entries()]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([key, amount]) => ({ key, label: categoryLabel(key), color: categoryColor(key), amount }));
}
