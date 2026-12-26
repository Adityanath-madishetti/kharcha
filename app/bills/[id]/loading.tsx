import { ChevronLeft } from "lucide-react";
import { Band } from "@/components/kharcha/band";
import { Bone, BoneRows } from "@/components/kharcha/skeleton";
import { BackLink, Screen } from "@/components/kharcha/ui";

export default function BillLoading() {
  return (
    <Screen>
      <Band
        title="Bill"
        subtitle={<Bone className="mt-1 h-3.5 w-32 bg-plum-deep" />}
        left={<BackLink href="/spending" icon={<ChevronLeft className="size-6" strokeWidth={2.2} />} />}
      />
      <main role="status" aria-label="Loading the bill" className="flex flex-col gap-4 px-5 pt-1.5 pb-5">
        <Bone className="h-8 w-2/3" />
        <Bone className="h-5 w-1/3" />
        <BoneRows count={4} />
      </main>
    </Screen>
  );
}
