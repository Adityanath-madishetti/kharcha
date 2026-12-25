import { Band } from "@/components/kharcha/band";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { Screen } from "@/components/kharcha/ui";

export default function Page() {
  return (
    <Screen>
      <Band title="Ask Kharcha" subtitle="Being built this week" />
      <main className="flex flex-1 flex-col gap-3 px-6 pt-4">
        <p className="text-lg leading-snug font-medium text-ink-soft">Ask before you buy, by typing or talking, and hear the answer in your language.</p>
        <p className="rounded-[14px] bg-notice px-3.5 py-3 text-[15px] font-medium text-notice-ink">
          This tab isn&apos;t ready yet. Scanning, typing and your khata already work.
        </p>
      </main>
      <BottomNav current="/ask" />
    </Screen>
  );
}
