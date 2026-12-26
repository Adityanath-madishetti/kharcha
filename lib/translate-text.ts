// Pure helpers for "Show in English", kept separate so they are unit-tested.

// Anything outside printable ASCII (Telugu, Devanagari, …) needs translating.
// Plain English names pass through untouched.
export function needsTranslation(text: string) {
  return /[^\x20-\x7E]/.test(text);
}

// Runs fn over items with at most `limit` in flight, keeping input order.
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// The price-memory matching key: the English name, lower-cased and trimmed,
// with a plain English plural on the last word folded to the singular, so
// "Tomatoes" and "Tomato" are one item. Deliberately simple: it only has to
// be applied the same way when saving and when looking up.
export function normalizeName(english: string | null | undefined) {
  const n = (english ?? "").toLowerCase().replace(/[.,;:!]+$/, "").replace(/\s+/g, " ").trim();
  if (!n) return null;
  return n.replace(/([a-z]+)$/, (w) => singular(w));
}

function singular(w: string) {
  if (w.length > 5 && w.endsWith("ies")) return w.slice(0, -3) + "y"; // berries → berry
  if (w.length >= 6 && w.endsWith("oes")) return w.slice(0, -2); // tomatoes → tomato
  if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1); // onions → onion
  return w;
}
