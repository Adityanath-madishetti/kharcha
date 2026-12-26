import { Band } from "@/components/kharcha/band";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { Bone, BoneRows } from "@/components/kharcha/skeleton";
import { Screen } from "@/components/kharcha/ui";

// Shown the moment Khata is tapped, while the server reads this month's
// figures. Same shape as the home screen, so nothing jumps when it arrives.
export default function HomeLoading() {
  return (
    <Screen>
      <div role="status" aria-label="Loading your khata" className="contents">
        <Band
          title="Kharcha"
          subtitle={<Bone className="mt-1 h-3.5 w-40 bg-plum-deep" />}
          right={<Bone className="size-11 flex-none rounded-full bg-plum-deep" />}
          as="section"
        >
          <div className="flex flex-col gap-4 px-5 pt-4">
            <div className="flex flex-col gap-2">
              <span className="text-base font-medium text-blush">Left to spend</span>
              <Bone className="h-[clamp(53px,19vw,80px)] w-[85%] rounded-xl bg-plum-deep" />
              <Bone className="h-4 w-48 bg-plum-deep" />
            </div>
            <div className="flex flex-col gap-2.5">
              <Bone className="h-[22px] w-full rounded-full bg-plum-deep" />
              <div className="grid grid-cols-2 gap-x-3">
                <Bone className="h-5 w-28 bg-plum-deep" />
                <Bone className="h-5 w-28 bg-plum-deep" />
              </div>
            </div>
          </div>
        </Band>
        <main className="flex flex-1 flex-col gap-[22px] px-5 pt-2.5 pb-5">
          <Bone className="h-[295px] w-full rounded-[20px]" />
          <BoneRows count={3} />
        </main>
      </div>
      <BottomNav current="/" />
    </Screen>
  );
}
