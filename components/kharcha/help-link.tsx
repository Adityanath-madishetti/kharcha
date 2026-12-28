import Link from "next/link";
import { CircleHelp } from "lucide-react";

// A round "?" in a tab's header band that opens the Help page at that tab's
// own section, so a confused user is one tap from a full explanation.
export function HelpLink({ section, label }: { section: string; label: string }) {
  return (
    <Link
      href={`/help?from=${section}#${section}`}
      aria-label={label}
      title={label}
      className="grid size-11 flex-none place-items-center rounded-full text-cream no-underline hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
    >
      <CircleHelp className="size-6" aria-hidden="true" />
    </Link>
  );
}
