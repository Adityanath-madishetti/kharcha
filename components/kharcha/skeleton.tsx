import { cn } from "@/lib/utils";

// A grey placeholder block shown while a page loads. Pulses gently, and holds
// still for people who ask for reduced motion.
export function Bone({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block animate-pulse rounded-lg bg-sand motion-reduce:animate-none", className)} />;
}

// Rows of a list (Recent, All spending) while they load.
export function BoneRows({ count = 4 }: { count?: number }) {
  return (
    <div className="flex flex-col">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b-[1.5px] border-dashed border-line py-3 last:border-b-0">
          <Bone className="size-11 flex-none rounded-xl" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Bone className="h-4 w-2/3" />
            <Bone className="h-3 w-1/3" />
          </div>
          <Bone className="h-5 w-14" />
        </div>
      ))}
    </div>
  );
}
