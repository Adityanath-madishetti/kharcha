import { Band } from "@/components/kharcha/band";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { Bone } from "@/components/kharcha/skeleton";
import { Screen } from "@/components/kharcha/ui";

export default function AnalysisLoading() {
  return (
    <Screen>
      <Band title="Analysis" subtitle={<Bone className="mt-1 h-3.5 w-40 bg-plum-deep" />} />
      <main role="status" aria-label="Loading analysis" className="flex flex-1 flex-col gap-4 px-5 pt-2.5 pb-5">
        <Bone className="h-[330px] w-full rounded-[20px]" />
        <Bone className="h-[140px] w-full rounded-[20px]" />
      </main>
      <BottomNav current="/analysis" />
    </Screen>
  );
}
