import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

// Buttons and small pieces in the Festive khata style. Kept as plain class
// recipes so every screen uses the same sizes, radii and colours.

export const btn = {
  primary:
    "inline-flex h-14 items-center justify-center gap-2.5 rounded-[14px] bg-plum px-5 text-lg font-extrabold text-white transition hover:bg-plum-deep active:translate-y-px disabled:opacity-60",
  outline:
    "inline-flex h-14 items-center justify-center gap-2 rounded-[14px] border-2 border-plum bg-white px-5 text-[17px] font-extrabold text-plum transition hover:bg-blush/40 active:translate-y-px disabled:opacity-60",
  danger:
    "inline-flex h-13 items-center justify-center gap-2 rounded-[14px] border-2 border-danger bg-transparent px-5 text-base font-extrabold text-danger transition hover:bg-danger/5 disabled:opacity-60",
  link: "inline-flex min-h-11 items-center justify-center gap-1.5 bg-transparent text-base font-bold text-plum underline underline-offset-[3px]",
  icon: "inline-flex size-11 flex-none items-center justify-center rounded-full text-cream transition hover:bg-white/10",
};

export function BackLink({ href, label = "Back", icon }: { href: string; label?: string; icon: ReactNode }) {
  return (
    <Link href={href} aria-label={label} className={cn(btn.icon, "text-cream hover:text-cream")}>
      {icon}
    </Link>
  );
}

export function Notice({ children, className, ...rest }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-[14px] border-[1.5px] border-notice-edge bg-notice px-3.5 py-3 text-[15px] leading-snug font-medium text-notice-ink",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function Soon({ children = "coming soon" }: { children?: ReactNode }) {
  return <span className="text-[13px] font-medium text-muted-ink">· {children}</span>;
}

export const inr = (n: number | null | undefined) =>
  n == null ? "₹—" : "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });

// Page shell: a phone-width column on the cream background.
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-cream", className)}>
      {children}
    </div>
  );
}
