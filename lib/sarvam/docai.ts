import "server-only";
import { sarvam } from "./client";
import { CATEGORIES, type CategoryKey } from "@/lib/categories";

// Sarvam Document AI (model "sarvam-vision-v1"), Extract pipeline.
// Extract returns typed fields straight from the image, so receipts need no
// separate parse-then-structure step.
//
// Gotchas, from the SDK types:
// - `schema` is a JSON string, not an object.
// - `file` is always an array, even for one document.
// - `job_id` is positional: getStatus(jobId), not getStatus({ job_id }).
// - Extract has no `content_type` option (that belongs to Parse). Handwritten,
//   printed and mixed documents all go through the same call.

export const DOC_AI_MODEL = "sarvam-vision-v1";

export const SOURCE_TYPES = [
  "handwritten_slip",
  "printed_receipt",
  "payment_screenshot",
  "bank_sms",
  "food_delivery",
  "other",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export type ExtractedItem = {
  name: string;
  category?: CategoryKey;
  quantity?: string;
  unit_price?: number;
  amount?: number;
};

export type ExtractedReceipt = {
  source_type?: SourceType;
  category?: CategoryKey;
  merchant?: string;
  date?: string;
  total?: number;
  items?: ExtractedItem[];
};

// The confidence tree mirrors the result: each leaf becomes { confidence, sources }.
export type ExtractOutcome = {
  jobId: string;
  status: string;
  receipt: ExtractedReceipt;
  annotations: Record<string, unknown>;
  elapsedMs: number;
};

const RECEIPT_SCHEMA = {
  type: "object",
  properties: {
    source_type: {
      type: "string",
      enum: [...SOURCE_TYPES],
      description:
        "What kind of document this is. handwritten_slip: written by hand on paper. printed_receipt: a printed or thermal bill. payment_screenshot: a UPI app confirmation (GPay, PhonePe, Paytm). bank_sms: a bank debit message. food_delivery: a Swiggy/Zomato-style order summary.",
    },
    merchant: {
      type: "string",
      description: "Shop, vendor or payee name, as written.",
    },
    category: {
      type: "string",
      enum: CATEGORIES.map((c) => c.key),
      description:
        "What the payment was mostly for, from the shop type or items. Matters most when there are no line items (a UPI screenshot or bank message). " +
        CATEGORIES.map((c) => `${c.key}: ${c.hint}`).join(". ") +
        ".",
    },
    date: {
      type: "string",
      description: "Date of the purchase as YYYY-MM-DD, if visible.",
    },
    total: {
      type: "number",
      description:
        "Final amount paid, in rupees, after any discount or rounding. Digits only, no currency symbol.",
    },
    items: {
      type: "array",
      description:
        "Line items. Leave empty for payment screenshots and bank messages that show only a total.",
      items: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description:
              "Item name exactly as written, in its original script (Telugu, Devanagari or English). Do not translate.",
          },
          quantity: {
            type: "string",
            description: "Quantity as written, e.g. '2kg', '1/2 kg', '250g', '1 dozen'.",
          },
          category: {
            type: "string",
            enum: CATEGORIES.map((c) => c.key),
            description: "Which category this item belongs to. " + CATEGORIES.map((c) => `${c.key}: ${c.hint}`).join(". ") + ".",
          },
          unit_price: { type: "number", description: "Price per unit in rupees, if shown." },
          amount: { type: "number", description: "Line amount in rupees." },
        },
      },
    },
  },
} as const;

const INSTRUCTIONS =
  "This is an Indian shop receipt, handwritten slip, payment screenshot or bank message. " +
  "Amounts are in Indian rupees; ignore the symbols ₹, Rs., and /-. " +
  "If an amount is struck out and rewritten, use the rewritten value. " +
  "Keep item names in the script they are written in.";

const TERMINAL = new Set(["completed", "partially_completed", "failed", "rejected"]);

export type ExtractOptions = {
  filename: string;
  contentType: string;
  // "indic" is Doc AI's default for Indian-language OCR; "en-IN" for English-only.
  language?: string;
  mode?: "basic" | "advanced";
  timeoutMs?: number;
};

export async function extractReceipt(
  data: Uint8Array | Blob,
  opts: ExtractOptions,
): Promise<ExtractOutcome> {
  const started = Date.now();
  const client = sarvam();

  const job = await client.docAi.extract({
    file: [{ data, filename: opts.filename, contentType: opts.contentType }],
    schema: JSON.stringify(RECEIPT_SCHEMA),
    instructions: INSTRUCTIONS,
    language: opts.language ?? "indic",
    mode: opts.mode ?? "basic",
    output_format: "json",
    model: DOC_AI_MODEL,
    auto_orient: true,
  });

  const deadline = started + (opts.timeoutMs ?? 90_000);
  let delay = 1_000;
  let status = job.status;
  while (!TERMINAL.has(status.toLowerCase())) {
    if (Date.now() + delay > deadline) {
      throw new Error(`Doc AI job ${job.job_id} still "${status}" after ${opts.timeoutMs ?? 90_000} ms`);
    }
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 1.5, 4_000);
    const s = await client.docAi.getStatus(job.job_id);
    status = s.status;
    if (s.error && TERMINAL.has(status.toLowerCase()) && status !== "completed") {
      throw new Error(`Doc AI job ${job.job_id} ${status}: ${JSON.stringify(s.error)}`);
    }
  }

  if (status !== "completed" && status !== "partially_completed") {
    throw new Error(`Doc AI job ${job.job_id} ended "${status}"`);
  }

  const results = await client.docAi.getResults(job.job_id);
  if (results.type !== "extract") {
    throw new Error(`Doc AI returned "${results.type}" results for an extract job`);
  }

  return {
    jobId: job.job_id,
    status,
    receipt: results.result as ExtractedReceipt,
    annotations: results.annotations,
    elapsedMs: Date.now() - started,
  };
}
