import { ChevronLeft } from "lucide-react";
import { Band } from "@/components/kharcha/band";
import { SpendingList } from "@/components/kharcha/spending-list";
import { BackLink, Screen } from "@/components/kharcha/ui";
import { loadAllReceipts } from "@/lib/khata";
import { todayIST } from "@/lib/dates";

export default async function SpendingPage() {
  const rows = await loadAllReceipts();
  return (
    <Screen>
      <Band
        title="All spending"
        subtitle={rows.length ? `${rows.length} entr${rows.length === 1 ? "y" : "ies"}` : "Nothing yet"}
        left={<BackLink href="/" icon={<ChevronLeft className="size-6" strokeWidth={2.2} />} />}
      />
      <SpendingList rows={rows} today={todayIST()} />
    </Screen>
  );
}
