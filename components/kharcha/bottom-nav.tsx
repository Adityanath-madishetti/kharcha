import Link from "next/link";
import { BarChart3, BookOpen, MessageSquare, UserRound } from "lucide-react";

const TABS = [
  { href: "/", label: "Khata", Icon: BookOpen },
  { href: "/analysis", label: "Analysis", Icon: BarChart3 },
  { href: "/ask", label: "Ask", Icon: MessageSquare },
  { href: "/knows", label: "Knows you", Icon: UserRound },
] as const;

export function BottomNav({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 z-10 grid h-[68px] flex-none grid-cols-4 border-t-2 border-sand bg-white pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map(({ href, label, Icon }) => {
        const on = href === current;
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 text-[13px] no-underline ${
              on ? "font-extrabold text-plum hover:text-plum" : "font-medium text-muted-ink hover:text-plum"
            }`}
          >
            <Icon className="size-[22px]" strokeWidth={2} aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
