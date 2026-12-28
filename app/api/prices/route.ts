import { NextResponse } from "next/server";
import { priceFlag, type PriceFlag } from "@/lib/pricing";
import { purchasesFor } from "@/lib/prices";
import { toEnglish } from "@/lib/sarvam/translate";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { currentUserId } from "@/lib/supabase/server";
import { needsTranslation, normalizeName } from "@/lib/translate-text";
import { spend } from "@/lib/usage";

// Price check for the confirm screen. Items in, one flag (or null) per item
// out, plus any English names it had to fetch so the screen can keep them.
// Reads only; nothing is saved here.

const MAX_ITEMS = 200;
const MAX_LEN = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Item = { name: string; name_en: string; quantity: string; amount: number | null };

const str = (v: unknown) => (typeof v === "string" ? v.slice(0, MAX_LEN).trim() : "");

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to check prices." }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.items) || body.items.length > MAX_ITEMS) {
    return NextResponse.json({ error: "Expected { items: [...] } with at most 200 items." }, { status: 400 });
  }
  const items: Item[] = body.items.map((i: Record<string, unknown>) => ({
    name: str(i?.name),
    name_en: str(i?.name_en),
    quantity: str(i?.quantity),
    amount: typeof i?.amount === "number" && Number.isFinite(i.amount) ? i.amount : null,
  }));
  const merchant = str(body.merchant);
  const merchantEn = str(body.merchant_en);
  const exclude = typeof body.exclude === "string" && UUID.test(body.exclude) ? body.exclude : undefined;

  try {
    // English for anything in another script that has none yet: names are
    // matched on their English, and shops are compared by name too.
    const want = [
      ...items.filter((i) => i.name && !i.name_en && needsTranslation(i.name)).map((i) => i.name),
      ...(merchant && !merchantEn && needsTranslation(merchant) ? [merchant] : []),
    ];
    // Over the daily limit, new names stay untranslated; the price check still runs.
    const allowed = want.length ? (await spend("translate", want.length)).ok : false;
    const got = allowed ? await toEnglish(want) : [];
    const en = new Map(want.map((t, i) => [t, got[i] ?? ""]));

    const names = items.map((i) => i.name_en || (needsTranslation(i.name) ? en.get(i.name) ?? "" : i.name));
    const shop = merchantEn || (needsTranslation(merchant) ? en.get(merchant) ?? "" : merchant) || merchant || null;
    const keys = names.map((n) => normalizeName(n));
    const history = await purchasesFor([...new Set(keys.filter((k): k is string => !!k))], exclude);

    const flags: (PriceFlag | null)[] = items.map((i, idx) => {
      const k = keys[idx];
      if (!k || i.amount == null) return null;
      return priceFlag({ amount: i.amount, quantity: i.quantity || null, shop }, history.get(k) ?? []);
    });
    return NextResponse.json({
      flags,
      english: { names: items.map((i) => (i.name_en ? "" : en.get(i.name) ?? "")), merchant: merchantEn ? "" : en.get(merchant) ?? "" },
    });
  } catch (err) {
    console.error("price check failed:", safeErrorMessage(err));
    return NextResponse.json({ error: "Couldn't check prices right now." }, { status: 502 });
  }
}
