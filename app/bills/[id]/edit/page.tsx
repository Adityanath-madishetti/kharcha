import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Band } from "@/components/kharcha/band";
import { ReceiptForm } from "@/components/kharcha/receipt-form";
import { BackLink, Screen } from "@/components/kharcha/ui";
import { loadReceipt } from "@/lib/khata";

export default async function EditBillPage({ params }: PageProps<"/bills/[id]/edit">) {
  const { id } = await params;
  const r = await loadReceipt(id);
  if (!r) notFound();
  return (
    <Screen>
      <Band
        title="Edit bill"
        subtitle="Change anything, then save"
        left={<BackLink href={`/bills/${r.id}`} icon={<ChevronLeft className="size-6" strokeWidth={2.2} />} />}
      />
      <ReceiptForm
        mode={{ kind: "edit", id: r.id }}
        footerNote="What's left updates as soon as you save."
        initial={{
          source_type: r.source_type ?? undefined,
          merchant: r.merchant ?? undefined,
          merchant_en: r.merchant_en ?? undefined,
          category: r.category ?? undefined,
          date: r.receipt_date ?? undefined,
          total: Number(r.total),
          items: (r.line_items ?? []).map((i) => ({
            name: i.description,
            name_en: i.description_en ?? undefined,
            category: i.category ?? undefined,
            quantity: i.quantity ?? undefined,
            amount: i.amount == null ? undefined : Number(i.amount),
            unit_price: i.unit_price == null ? undefined : Number(i.unit_price),
          })),
        }}
      />
    </Screen>
  );
}
