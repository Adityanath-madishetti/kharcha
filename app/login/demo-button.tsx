"use client";

import { useFormStatus } from "react-dom";
import { Sparkles } from "lucide-react";
import { T } from "@/components/kharcha/lang";
import { tryDemo } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-describedby="demo-hint" className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 bg-transparent text-base font-bold text-plum disabled:opacity-70">
      <Sparkles className="size-5" aria-hidden="true" />
      {pending ? "Setting up sample data…" : <T inline>Try with sample data</T>}
    </button>
  );
}

export function DemoButton() {
  return (
    <form action={tryDemo} className="flex flex-col items-center">
      <Submit />
      <span id="demo-hint" className="-mt-1 text-[13px] text-muted-ink">
        No sign-up. Three months of sample bills, yours to explore.
      </span>
    </form>
  );
}
