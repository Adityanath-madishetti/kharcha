import { AskBox } from "@/components/kharcha/ask-box";
import { Band } from "@/components/kharcha/band";
import { HelpLink } from "@/components/kharcha/help-link";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { Screen, inr } from "@/components/kharcha/ui";
import { leftToSpend } from "@/lib/budget";
import { loadHome } from "@/lib/khata";
import { loadKnowledge } from "@/lib/knows";

// Ask before you buy. The header shows the same left to spend as home, so the
// answer below is plainly about that number.

export default async function AskPage() {
  const [h, k] = await Promise.all([loadHome(), loadKnowledge()]);
  const { left } = leftToSpend({ budget: h.budget, spent: h.spent, daysLeft: h.month.daysLeft, committed: k.committed, setAside: k.setAside });
  const subtitle =
    left == null ? "Set a budget on Khata to get answers" : left >= 0 ? `${inr(left)} left to spend this month` : `${inr(-left)} over this month`;
  return (
    <Screen>
      <Band title="Ask Kharcha" subtitle={subtitle} right={<HelpLink section="ask" label="How Ask works" />} />
      <main className="flex flex-1 flex-col gap-4 px-5 pt-2.5 pb-5">
        <AskBox />
      </main>
      <BottomNav current="/ask" />
    </Screen>
  );
}
