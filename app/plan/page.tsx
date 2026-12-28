import { redirect } from "next/navigation";
import { Band } from "@/components/kharcha/band";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { PlanScreen } from "@/components/kharcha/plan-screen";
import { Screen } from "@/components/kharcha/ui";
import { monthName } from "@/lib/dates";
import { loadPlanContext } from "@/lib/rehearse-data";
import { currentUserId } from "@/lib/supabase/server";

// Plan: rehearse your month before it happens (D44). The rehearsal is worked
// out from the user's own bills and Knows-you cards by lib/rehearse.ts, in the
// browser too, so a change moves the calendar at once. The planner (Sarvam
// 105B on Token Factory, with Sarvam Prism for "what's a want") proposes
// changes; nothing is saved until "Lock in the plan".

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  if (!(await currentUserId())) redirect("/login");
  const ctx = await loadPlanContext((await searchParams).m ?? null);
  const subtitle = ctx.budget != null ? `${monthName(ctx.month)} · rehearsed from your own bills` : `${monthName(ctx.month)} · set a budget to plan against`;
  return (
    <Screen>
      <Band title="Plan your month" subtitle={subtitle} />
      <main className="flex flex-1 flex-col gap-5 px-5 pt-1.5 pb-6">
        {ctx.failed && (
          <p role="alert" className="rounded-[14px] bg-notice px-3.5 py-3 text-[15px] font-medium text-notice-ink">
            Some of your data couldn&apos;t be read just now, so this plan may be incomplete. Try again in a moment.
          </p>
        )}
        <PlanScreen
          key={ctx.month}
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
