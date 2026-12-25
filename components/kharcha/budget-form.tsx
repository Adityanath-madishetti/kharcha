"use client";

import { useActionState } from "react";
import { setBudget, type BudgetState } from "@/app/actions";
import { btn } from "./ui";

export function BudgetForm({ monthLabel }: { monthLabel: string }) {
  const [state, action, pending] = useActionState<BudgetState, FormData>(setBudget, {});
  return (
    <form action={action} className="flex flex-col gap-2.5 rounded-[20px] border-2 border-ink bg-white p-4 shadow-khata">
      <span className="text-[13px] font-extrabold text-plum">Step 1</span>
      <label htmlFor="bud" className="text-xl leading-tight font-extrabold">
        How much can you spend in {monthLabel}?
      </label>
      <div className="flex h-16 items-center gap-1.5 rounded-[14px] border-2 border-ink bg-cream px-3.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-teal">
        <span aria-hidden="true" className="text-[30px] font-extrabold text-plum">₹</span>
        <input
          id="bud"
          name="amount"
          inputMode="numeric"
          placeholder="30,000"
          required
          aria-describedby="bud-hint"
          className="min-w-0 flex-1 border-0 bg-transparent text-[30px] font-extrabold text-ink outline-none placeholder:text-pale"
        />
      </div>
      <span id="bud-hint" className="text-sm text-muted-ink">
        One amount for the whole month. Rent and goals can come later.
      </span>
      {state.error && <p role="alert" className="text-[15px] font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className={btn.primary}>
        {pending ? "Saving…" : "Set budget"}
      </button>
    </form>
  );
}
