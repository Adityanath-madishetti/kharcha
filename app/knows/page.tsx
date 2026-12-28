import { Band } from "@/components/kharcha/band";
import { HelpLink } from "@/components/kharcha/help-link";
import { T } from "@/components/kharcha/lang";
import { BottomNav } from "@/components/kharcha/bottom-nav";
import { KnowledgeItem } from "@/components/kharcha/knowledge-item";
import { KnowsInput } from "@/components/kharcha/knows-input";
import { Notice, Screen, inr } from "@/components/kharcha/ui";
import { loadHome } from "@/lib/khata";
import { loadKnowledge } from "@/lib/knows";
import type { KnowledgeRow } from "@/lib/knowledge";
import type { ReactNode } from "react";

// "Knows you": what the user has told Kharcha, in their own words, and how it
// changes this month's "left to spend".

export default async function KnowsPage() {
  const [k, h] = await Promise.all([loadKnowledge(), loadHome()]);
  const today = h.today;
  const status = new Map(k.commitments.map((c) => [c.id, c]));
  const goals = new Map(k.goals.map((g) => [g.id, g]));
  const spentBy = new Map(h.byCategory.map((c) => [c.key as string, c.amount]));
  const of = (kind: KnowledgeRow["kind"]) => k.rows.filter((r) => r.kind === kind);
  // In summarize()'s order: still to pay by due date, then paid, then later.
  const rank = new Map(k.commitments.map((c, i) => [c.id, i]));
  const payments = of("commitment").sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
  const empty = k.rows.length === 0;

  const item = (r: KnowledgeRow) => (
    <KnowledgeItem key={r.id} row={r} status={status.get(r.id)} goal={goals.get(r.id)} spent={spentBy.get(r.category ?? "") ?? 0} today={today} />
  );

  return (
    <Screen>
      <Band title="Knows you" subtitle={empty ? "Tell Kharcha what's coming" : `${k.rows.length} thing${k.rows.length === 1 ? "" : "s"} Kharcha keeps in mind`} right={<HelpLink section="knows" label="How Knows you works" />} />
      <main className="flex flex-1 flex-col gap-[22px] px-5 pt-2.5 pb-5">
        {(k.committed > 0 || k.setAside > 0) && (
          <p className="rounded-[14px] bg-mint px-3.5 py-3 text-[15px] leading-snug font-medium text-mint-ink">
            {k.committed > 0 && <><b>{inr(k.committed)}</b> still to pay</>}
            {k.committed > 0 && k.setAside > 0 && " and "}
            {k.setAside > 0 && <><b>{inr(k.setAside)}</b> set aside for goals</>}{" "}
            this month{h.budget != null ? " — already taken out of left to spend." : ". Set a budget on Khata to see what's left."}
          </p>
        )}
        {k.failed && <Notice>Kharcha couldn&apos;t load everything it knows just now. Pull to refresh in a moment.</Notice>}

        <KnowsInput today={today} first={empty} />

        {payments.length > 0 && <Group title="Payments" hint="Ones still to pay come off left to spend until you mark them paid">{payments.map(item)}</Group>}
        {of("goal").length > 0 && <Group title="Goals">{of("goal").map(item)}</Group>}
        {of("target").length > 0 && <Group title="Spending caps" hint="This month so far">{of("target").map(item)}</Group>}
        {of("context").length > 0 && <Group title="Keep in mind">{of("context").map(item)}</Group>}

        {empty && (
          <p className="rounded-2xl border-2 border-dashed border-line p-4 text-[15px] leading-snug text-muted-ink">
            Once Kharcha knows your rent, EMIs and goals, <b className="text-ink">left to spend</b> on your khata takes them out first, so the number you see is money you really have.
          </p>
        )}
      </main>
      <BottomNav current="/knows" />
    </Screen>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col rounded-[20px] border-2 border-ink bg-white px-3.5 pt-2.5 pb-1 shadow-khata">
      <div className="flex flex-col">
        <h2 className="text-[19px] font-extrabold text-plum"><T>{title}</T></h2>
        {hint && <span className="text-[13px] font-medium text-muted-ink">{hint}</span>}
      </div>
      {children}
    </section>
  );
}
