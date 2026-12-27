import { Band } from "@/components/kharcha/band";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { Bone } from "@/components/kharcha/skeleton";
import { Screen } from "@/components/kharcha/ui";

export default function AskLoading() {
  return (
    <Screen>
      <Band title="Ask Kharcha" subtitle={<Bone className="mt-1 h-3.5 w-40 bg-plum-deep" />} />
      <main role="status" aria-label="Loading Ask" className="flex flex-1 flex-col gap-4 px-5 pt-2.5 pb-5">
        <Bone className="h-[300px] w-full rounded-[20px]" />
      </main>
      <BottomNav current="/ask" />
    </Screen>
  );
}
