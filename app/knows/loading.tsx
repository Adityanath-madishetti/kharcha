import { Band } from "@/components/kharcha/band";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { Bone, BoneRows } from "@/components/kharcha/skeleton";
import { Screen } from "@/components/kharcha/ui";

export default function KnowsLoading() {
  return (
    <Screen>
      <Band title="Knows you" subtitle={<Bone className="mt-1 h-3.5 w-40 bg-plum-deep" />} />
      <main role="status" aria-label="Loading what Kharcha knows" className="flex flex-1 flex-col gap-[22px] px-5 pt-2.5 pb-5">
        <Bone className="h-[236px] w-full rounded-[20px]" />
        <BoneRows count={3} />
      </main>
      <BottomNav current="/knows" />
    </Screen>
  );
}
