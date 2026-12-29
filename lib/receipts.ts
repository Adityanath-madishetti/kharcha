// Shared between the client (capture screen) and the server (save action).

import { isCategory, mainCategory } from "@/lib/categories";
import { normalizeName } from "@/lib/translate-text";

export type DraftItem = {
  name: string;
  name_en?: string;
  category?: string;
  quantity?: string;
  unit_price?: number;
  amount?: number;
};

export type DraftReceipt = {
  source_type?: string;
  merchant?: string;
  merchant_en?: string;
  category?: string;
  date?: string;
  total?: number;
  items?: DraftItem[];
};

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;

const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 200) || null : null);

// Re-validate everything on the server: the client is never trusted with money.
export function cleanDraft(d: DraftReceipt) {
  const total = num(d.total);
  const date = typeof d.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : null;
  const items = (Array.isArray(d.items) ? d.items : [])
    .filter((i) => typeof i?.name === "string" && i.name.trim())
    .slice(0, 200)
    .map((i, position) => {
      const description_en = text(i.name_en);
      return {
        position,
        description: i.name.trim().slice(0, 200),
        description_en,
        normalized_name: normalizeName(description_en),
        quantity: typeof i.quantity === "string" ? i.quantity.slice(0, 50) : null,
        unit_price: num(i.unit_price),
        amount: num(i.amount),
        category: isCategory(i.category) ? i.category : null,
      };
    });
  return {
    total,
    date,
    merchant: text(d.merchant),
    merchant_en: text(d.merchant_en),
    // The bill's main category: most spend among its items, else the user's pick.
    category: mainCategory(items, d.category),
    source_type: typeof d.source_type === "string" ? d.source_type.slice(0, 40) : null,
    items,
  };
}

export const SOURCE_LABEL: Record<string, string> = {
  handwritten_slip: "Handwritten slip",
  printed_receipt: "Printed bill",
  payment_screenshot: "UPI screenshot",
  bank_sms: "Bank SMS",
  food_delivery: "Food delivery order",
  spoken: "Said out loud",
  monthly_card: "Monthly card",
  other: "Bill",
};

// How a saved entry got into the khata, for list rows: "printed bill", "typed".
export function originLabel(source: string, sourceType: string | null) {
  if (source === "manual") return "typed";
  if (source === "voice") return "spoken";
  return (SOURCE_LABEL[sourceType ?? ""] ?? "photo").toLowerCase();
}

// The Total box on the confirm screen. A typed or spoken entry that came with
// no total follows its items (Tomato ₹60 + Onion ₹60 shows ₹120) until the
// person types a total of their own; a scanned bill shows what the bill said.
export function shownTotal(typed: string, follows: boolean, itemSum: number) {
  return follows && typed.trim() === "" && itemSum > 0 ? String(itemSum) : typed;
}
