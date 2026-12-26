// Price memory: what you usually pay for an item, and whether a new price is
// noticeably more. Plain arithmetic over your own saved bills — no AI. The
// only AI step is upstream: Sarvam Translate gives each item an English name,
// and that name (lower-cased) is the key that matches "టమాటా" with "tomato".

export type Unit = "kg" | "l" | "pc" | "pkt" | "n";

// Words people write after a number on an Indian bill, mapped to a base unit.
const UNITS: [RegExp, Unit, number][] = [
  [/^(kg|kgs|kilo|kilos|kilogram|kilograms|కిలో|కిలోలు|కేజీ|किलो|किग्रा)$/, "kg", 1],
  [/^(g|gm|gms|gr|grm|gram|grams|గ్రా|గ్రాములు|ग्राम)$/, "kg", 0.001],
  [/^(l|lt|ltr|ltrs|litre|litres|liter|liters|లీటర్|లీటరు|लीटर)$/, "l", 1],
  [/^(ml|mls)$/, "l", 0.001],
  [/^(pc|pcs|piece|pieces|nos|no|unit|units)$/, "pc", 1],
  [/^(dozen|doz|dz|డజను|दर्जन)$/, "pc", 12],
  [/^(pkt|pkts|packet|packets|pack|packs|pouch)$/, "pkt", 1],
];

// "2kg", "1/2 kg", "½ kg", "500g", "1 dozen", "2 L", "3 pcs", "2" → amount in
// a base unit (kg, litre, piece, packet, or a bare count). Anything else → null.
export function parseQuantity(input: string | null | undefined): { value: number; unit: Unit } | null {
  if (!input) return null;
  const s = input
    .toLowerCase()
    .trim()
    .replace(/(\d)\s*½/g, "$1.5")
    .replace(/½/g, "0.5")
    .replace(/¼/g, "0.25")
    .replace(/¾/g, "0.75")
    .replace(/\.$/, "");
  const m = s.match(/^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?\s*([^\d\s.]*)\.?$/u);
  if (!m) return null;
  let value = Number(m[1]);
  if (m[2]) value = value / Number(m[2]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const word = m[3];
  if (!word) return { value, unit: "n" };
  for (const [re, unit, factor] of UNITS) {
    if (re.test(word)) return { value: value * factor, unit };
  }
  return null;
}

export type Purchase = {
  amount: number | null;
  quantity: string | null;
  shop: string | null; // shop name as shown, English when we have it
};

type Priced = { price: number; qty: number; unit: string; shop: string | null; shopKey: string };

export const shopKey = (shop: string | null | undefined) => (shop ?? "").toLowerCase().replace(/\s+/g, " ").trim();

// A line's price per unit. Lines are only compared with lines in the same unit:
// per kg with per kg, "1 bunch" with "1 bunch", and a line with no quantity
// only with another line with no quantity at the same shop.
function priced(p: Purchase): Priced | null {
  if (p.amount == null || !(p.amount > 0)) return null;
  const sk = shopKey(p.shop);
  const q = parseQuantity(p.quantity);
  if (q) return { price: p.amount / q.value, qty: q.value, unit: q.unit, shop: p.shop, shopKey: sk };
  const raw = (p.quantity ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  if (raw) return { price: p.amount, qty: 1, unit: `raw:${raw}`, shop: p.shop, shopKey: sk };
  return { price: p.amount, qty: 1, unit: `line@${sk}`, shop: p.shop, shopKey: sk };
}

export function median(xs: number[]) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export type PriceFlag = {
  paid: number; // per unit, this time
  usual: number; // per unit, your usual
  per: string; // "/kg", "/L", " each", " a packet", or "" when there's no unit
  extra: number; // rupees more on this line than at your usual price
  count: number; // past purchases the usual is based on
  usualShop: string | null; // where you usually buy it, when that's somewhere else
  here: boolean; // your usual is this same shop
};

// Thresholds: at least 2 past purchases, at least 15% more, at least ₹5 more
// on the line. Below that, say nothing.
export const MIN_HISTORY = 2;
export const MIN_RATIO = 1.15;
export const MIN_EXTRA = 5;

const PER: Record<Unit, string> = { kg: "/kg", l: "/L", pc: " each", pkt: " a packet", n: " each" };

export function priceFlag(current: Purchase, history: Purchase[]): PriceFlag | null {
  const cur = priced(current);
  if (!cur) return null;
  const comps = history.map(priced).filter((h): h is Priced => h != null && h.unit === cur.unit);
  if (comps.length < MIN_HISTORY) return null;

  // Where you mostly buy it: a shop with at least half of the purchases.
  const byShop = new Map<string, Priced[]>();
  for (const c of comps) byShop.set(c.shopKey, [...(byShop.get(c.shopKey) ?? []), c]);
  let main: Priced[] | null = null;
  for (const list of byShop.values()) if (list.length * 2 >= comps.length && (!main || list.length > main.length)) main = list;

  const named = main != null && main[0].shopKey !== "";
  const elsewhere = named && main![0].shopKey !== cur.shopKey;
  const here = named && main![0].shopKey === cur.shopKey;
  // Your usual is your usual shop's price, whether you're there or elsewhere.
  const basis = named && main ? main : comps;
  const usual = median(basis.map((c) => c.price));
  const extra = (cur.price - usual) * cur.qty;
  if (!(cur.price >= usual * MIN_RATIO) || extra < MIN_EXTRA) return null;

  return {
    paid: round2(cur.price),
    usual: round2(usual),
    per: cur.unit in PER ? PER[cur.unit as Unit] : "",
    extra: Math.round(extra),
    count: basis.length,
    usualShop: elsewhere && main ? main[0].shop : null,
    here,
  };
}

// For home: the latest line, within `days` of today, that cost noticeably more
// than what was paid for the same item before it. History for each line is
// only the purchases made before it, so a bill never flags against itself.
export type DatedLine = Purchase & {
  key: string | null; // normalized_name
  name: string; // shown name, English when we have it
  receiptId: string;
  date: string; // effective date, YYYY-MM-DD
  createdAt: string;
};

export function latestOvercharge(lines: DatedLine[], today: string, days = 14) {
  const from = addDays(today, -days);
  const before = (a: DatedLine, b: DatedLine) => a.date < b.date || (a.date === b.date && a.createdAt < b.createdAt);
  const recent = lines
    .filter((l) => l.key && l.date >= from && l.date <= today)
    .sort((a, b) => (before(a, b) ? 1 : before(b, a) ? -1 : 0)); // newest first
  let best: { line: DatedLine; flag: PriceFlag } | null = null;
  for (const line of recent) {
    if (best && line.receiptId !== best.line.receiptId) break; // only the newest flagged bill
    const history = lines.filter((h) => h.key === line.key && h.receiptId !== line.receiptId && before(h, line));
    const flag = priceFlag(line, history);
    if (flag && (!best || flag.extra > best.flag.extra)) best = { line, flag };
  }
  return best && { name: best.line.name, shop: best.line.shop, date: best.line.date, ...best.flag };
}

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const round2 = (n: number) => Math.round(n * 100) / 100;
