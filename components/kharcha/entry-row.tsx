import Link from "next/link";
import { ChevronRight, Mic, PenLine, Receipt, Smartphone } from "lucide-react";
import { originLabel } from "@/lib/receipts";
import { categoryLabel } from "@/lib/categories";
import { inr } from "./ui";

type Entry = {
  id: string;
  source: string;
  source_type: string | null;
  category?: string | null;
  merchant: string | null;
  total: number;
  itemCount?: number;
};

function Chip({ source, sourceType }: { source: string; sourceType: string | null }) {
  const base = "flex size-[42px] flex-none items-center justify-center rounded-xl";
  if (source === "voice") return <span className={`${base} bg-mint text-mint-ink`}><Mic className="size-5" /></span>;
  if (source === "manual") return <span className={`${base} bg-mint text-mint-ink`}><PenLine className="size-5" /></span>;
  if (sourceType === "payment_screenshot" || sourceType === "bank_sms" || sourceType === "food_delivery")
    return <span className={`${base} bg-blush text-plum`}><Smartphone className="size-5" /></span>;
  return <span className={`${base} bg-marigold-soft text-marigold-ink`}><Receipt className="size-5" /></span>;
}

export function EntryRow({
  e,
  when,
  chip = true,
  amount,
  note,
}: {
  e: Entry;
  when?: string;
  chip?: boolean;
  amount?: number; // shown instead of the total, e.g. one category's share
  note?: string;
}) {
  const meta = [
    e.category !== undefined ? categoryLabel(e.category) : null,
    e.itemCount ? `${e.itemCount} item${e.itemCount === 1 ? "" : "s"}` : null,
    originLabel(e.source, e.source_type),
    when,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Link
      href={`/bills/${e.id}`}
      className="flex min-h-[62px] items-center gap-3 border-b-[1.5px] border-dashed border-line text-ink no-underline last:border-b-0 hover:text-ink"
    >
      {chip && <Chip source={e.source} sourceType={e.source_type} />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base leading-tight font-semibold">{e.merchant || "Unnamed"}</span>
        <span className="truncate text-[13px] font-medium text-muted-ink">{meta}</span>
      </span>
      <span className="flex flex-none flex-col items-end">
        <span className="text-[17px] font-extrabold tabular-nums">{inr(amount ?? e.total)}</span>
        {note && <span className="text-xs font-medium text-muted-ink tabular-nums">{note}</span>}
      </span>
      {!chip && <ChevronRight className="size-[18px] flex-none text-pale" />}
    </Link>
  );
}
