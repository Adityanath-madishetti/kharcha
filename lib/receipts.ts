// Shared between the client (capture screen) and the server (save action).

export type DraftItem = {
  name: string;
  quantity?: string;
  unit_price?: number;
  amount?: number;
};

export type DraftReceipt = {
  source_type?: string;
  merchant?: string;
  date?: string;
  total?: number;
  items?: DraftItem[];
};

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;

// Re-validate everything on the server: the client is never trusted with money.
export function cleanDraft(d: DraftReceipt) {
  const total = num(d.total);
  const date = typeof d.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : null;
  const items = (Array.isArray(d.items) ? d.items : [])
    .filter((i) => typeof i?.name === "string" && i.name.trim())
    .slice(0, 200)
    .map((i, position) => ({
      position,
      description: i.name.trim().slice(0, 200),
      quantity: typeof i.quantity === "string" ? i.quantity.slice(0, 50) : null,
      unit_price: num(i.unit_price),
      amount: num(i.amount),
    }));
  return {
    total,
    date,
    merchant: typeof d.merchant === "string" ? d.merchant.trim().slice(0, 200) || null : null,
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
  other: "Bill",
};

// How a saved entry got into the khata, for list rows: "printed bill", "typed".
export function originLabel(source: string, sourceType: string | null) {
  if (source === "manual") return "typed";
  if (source === "voice") return "spoken";
  return (SOURCE_LABEL[sourceType ?? ""] ?? "photo").toLowerCase();
}
