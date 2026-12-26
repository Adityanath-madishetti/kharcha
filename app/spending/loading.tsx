import { ChevronLeft } from "lucide-react";
import { Band } from "@/components/kharcha/band";
import { Bone, BoneRows } from "@/components/kharcha/skeleton";
import { BackLink, Screen } from "@/components/kharcha/ui";

export default function SpendingLoading() {
  return (
    <Screen>
      <Band
        title="All spending"
        subtitle={<Bone className="mt-1 h-3.5 w-20 bg-plum-deep" />}
        left={<BackLink href="/" icon={<ChevronLeft className="size-6" strokeWidth={2.2} />} />}
      />
      <main role="status" aria-label="Loading your spending" className="flex flex-col gap-4 px-5 pt-1.5 pb-5">
        <Bone className="h-[46px] w-full rounded-[10px]" />
        <div className="flex gap-2">
          <Bone className="h-9 w-14 rounded-full" />
          <Bone className="h-9 w-24 rounded-full" />
          <Bone className="h-9 w-20 rounded-full" />
        </div>
        <BoneRows count={6} />
      </main>
    </Screen>
  );
}
