import { redirect } from "next/navigation";
import { Band } from "@/components/kharcha/band";
import { HelpLink } from "@/components/kharcha/help-link";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { PlanScreen } from "@/components/kharcha/plan-screen";
import { Screen } from "@/components/kharcha/ui";
import { monthName } from "@/lib/dates";
import { loadPlanContext } from "@/lib/rehearse-data";
import { currentUserId } from "@/lib/supabase/server";

// Plan: a chat with Kharcha about your money, opening on how the month goes
// (D44, D45). Sarvam 105B on Token Factory works through tools over the user's
// own bills; Sarvam Prism ranks what's a want; Sarvam's web search (Managed
// Agents) looks up prices and rules. Plan changes are previews until "Save".

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  const ctx = await loadPlanContext((await searchParams).m ?? null);
  const subtitle = ctx.budget != null ? `Ask about your money, or plan ${monthName(ctx.month)}` : `Ask about your money · set a budget to plan ${monthName(ctx.month)}`;
  return (
    <Screen>
      <Band title="Plan with Kharcha" subtitle={subtitle} right={<HelpLink section="plan" label="How the Plan tab works" />} />
      <main className="flex flex-1 flex-col gap-4 px-5 pt-1.5">
        {ctx.failed && (
          <p role="alert" className="rounded-[14px] bg-notice px-3.5 py-3 text-[15px] font-medium text-notice-ink">
            Some of your data couldn&apos;t be read just now, so this plan may be incomplete. Try again in a moment.
          </p>
        )}
        <PlanScreen
          key={ctx.month}
          userId={userId}
          today={ctx.today}
          month={ctx.month}
          months={ctx.months}
          budget={ctx.budget}
          budgetFrom={ctx.budgetFrom}
          bills={ctx.bills}
          knowledge={ctx.knowledge}
        />
      </main>
      <BottomNav current="/plan" />
    </Screen>
  );
}
