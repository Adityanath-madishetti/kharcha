import { signOut } from "@/app/login/actions";

// Shown on Home to a demo-mode guest, so it's clear the khata is sample data
// and how to leave it.
export function GuestStrip() {
  return (
    <section aria-label="Sample data" className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-marigold-ink/50 bg-marigold-soft px-3.5 py-2.5">
      <p className="min-w-0 flex-1 text-sm leading-snug font-medium text-ink">
        <b className="font-extrabold">You&apos;re exploring sample data.</b> Add, scan or ask anything. It&apos;s private to you
        and cleared when you leave.
      </p>
      <form action={signOut}>
        <button type="submit" className="min-h-11 flex-none rounded-xl border-2 border-ink bg-white px-3 text-sm font-extrabold text-ink active:translate-y-px">
          Leave
        </button>
      </form>
    </section>
  );
}
