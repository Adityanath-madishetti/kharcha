import Link from "next/link";
import { BarChart3, BookOpen, CalendarRange, MessageSquare, UserRound } from "lucide-react";
import { T } from "./lang";

const TABS = [
  { href: "/", label: "Khata", Icon: BookOpen },
  { href: "/plan", label: "Plan", Icon: CalendarRange },
  { href: "/analysis", label: "Analysis", Icon: BarChart3 },
  { href: "/ask", label: "Ask", Icon: MessageSquare },
  { href: "/knows", label: "Knows you", Icon: UserRound },
] as const;

export function BottomNav({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 z-10 grid h-[68px] flex-none grid-cols-5 border-t-2 border-sand bg-white pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map(({ href, label, Icon }) => {
        const on = href === current;
        // The current tab is not a link: tapping it would only refetch the
        // page you are already on, with nothing visible happening.
        if (on) {
          return (
            <span
              key={href}
              aria-current="page"
              className="flex flex-col items-center justify-center gap-0.5 text-[12px] font-extrabold text-plum min-[360px]:text-[13px]"
            >
              <Icon className="size-[22px]" strokeWidth={2} aria-hidden="true" />
              <span className="w-full overflow-hidden px-0.5 text-center leading-tight whitespace-nowrap [&>span:first-child]:truncate [&>span:last-child]:whitespace-normal"><T fit>{label}</T></span>
            </span>
          );
        }
        return (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center justify-center gap-0.5 text-[12px] font-medium text-muted-ink min-[360px]:text-[13px] no-underline hover:text-plum"
          >
            <Icon className="size-[22px]" strokeWidth={2} aria-hidden="true" />
            <span className="w-full overflow-hidden px-0.5 text-center leading-tight whitespace-nowrap [&>span:first-child]:truncate [&>span:last-child]:whitespace-normal"><T fit>{label}</T></span>
          </Link>
        );
      })}
    </nav>
  );
}
