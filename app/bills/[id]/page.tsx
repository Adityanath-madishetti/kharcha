import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Band } from "@/components/kharcha/band";
import { DeleteBill } from "@/components/kharcha/delete-bill";
import { BackLink, Screen, inr } from "@/components/kharcha/ui";
import { effectiveDate, longDate } from "@/lib/dates";
import { loadReceipt } from "@/lib/khata";
import { SOURCE_LABEL } from "@/lib/receipts";
import { categoryLabel } from "@/lib/categories";

export default async function BillPage({ params }: PageProps<"/bills/[id]">) {
  const { id } = await params;
  const r = await loadReceipt(id);
  if (!r) notFound();

  const items = r.line_items ?? [];
  const saved = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  }).format(new Date(r.created_at));
  const how =
    r.source === "manual"
      ? { title: "Typed in", note: "Entered by hand" }
      : r.source === "voice"
        ? { title: "Said out loud", note: "Heard by Sarvam Dictate, checked by you" }
        : r.source_type === "monthly_card"
          ? { title: "Monthly bill check", note: "Monthly card, checked by you" }
          : { title: "Added by photo", note: `${SOURCE_LABEL[r.source_type ?? ""] ?? "Bill"}, checked by you` };

  return (
    <Screen>
      <Band
        title="Bill"
        subtitle={`Saved ${saved}`}
        left={<BackLink href="/spending" icon={<ChevronLeft className="size-6" strokeWidth={2.2} />} />}
        right={
          <Link href={`/bills/${r.id}/edit`} className="flex min-h-11 items-center rounded-full border-2 border-marigold px-4 font-extrabold text-marigold no-underline hover:text-marigold">
            Edit
          </Link>
        }
      />
      <main className="flex flex-1 flex-col gap-[18px] px-5 pt-1.5 pb-6">
        <div className="flex flex-col gap-1.5 rounded-[18px] border-2 border-ink bg-white p-4 shadow-khata">
          <span className="text-[22px] leading-tight font-extrabold">{r.merchant || "Unnamed"}</span>
          {r.merchant_en && r.merchant_en !== r.merchant && <span className="text-[15px] text-muted-ink">{r.merchant_en}</span>}
          <span className="text-[15px] text-muted-ink">{longDate(effectiveDate(r.receipt_date, r.created_at))}</span>
          <div className="mt-1.5 flex items-end justify-between gap-3">
            <span className="rounded-full bg-blush px-3 py-0.5 text-sm font-bold text-plum">{categoryLabel(r.category)}</span>
            <span className="text-[40px] leading-none font-extrabold text-plum tabular-nums">{inr(r.total)}</span>
          </div>
        </div>

        <div className="flex flex-col">
          <span className="text-base font-bold">{how.title}</span>
          <span className="text-sm text-muted-ink">{how.note}</span>
        </div>

        {items.length > 0 && (
          <section aria-label="Items" className="flex flex-col">
            <h2 className="text-[19px] leading-snug font-extrabold text-plum">
              {items.length} item{items.length === 1 ? "" : "s"}
            </h2>
            {items.map((i) => (
              <div key={i.id} className="flex min-h-[52px] items-center justify-between gap-3 border-b-[1.5px] border-dashed border-line">
                <span className="flex min-w-0 flex-col">
                  <span className="text-base font-semibold">{i.description_en || i.description}</span>
                  {((i.description_en && i.description_en !== i.description) || i.quantity || (i.category && i.category !== r.category)) && (
                    <span className="text-[13px] text-muted-ink">
                      {[i.description_en && i.description_en !== i.description ? i.description : null, i.quantity, i.category && i.category !== r.category ? categoryLabel(i.category) : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                </span>
                <span className="text-base font-bold tabular-nums">{inr(i.amount)}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2.5 text-lg font-extrabold">
              <span>Total</span>
              <span className="tabular-nums">{inr(r.total)}</span>
            </div>
          </section>
        )}

        <DeleteBill id={r.id} total={Number(r.total)} />
      </main>
    </Screen>
  );
}
