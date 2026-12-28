import type { ReactNode } from "react";
import { T } from "./lang";

// The plum header band from the design: a marigold toran along the top and a
// scalloped edge where it meets the cream page. Decorative SVG only.

const TORAN = `<svg width="100%" height="40" viewBox="0 0 390 40" preserveAspectRatio="xMidYMin slice" aria-hidden="true" style="display:block"><defs><g id="k-tg"><line x1="0" y1="0" x2="0" y2="24" stroke="#2E7D32" stroke-width="1.5"/><circle cx="0" cy="8" r="5" fill="#FF8F1F"/><circle cx="0" cy="18" r="5" fill="#FFC21A"/><path d="M0 22 L-3.5 29 L0 33 L3.5 29 Z" fill="#2E9E4B"/></g></defs><rect width="390" height="7" fill="#2E7D32"/><path d="M0 7 Q 24 18 48 7 Q 72 18 97 7 Q 121 18 146 7 Q 170 18 195 7 Q 219 18 243 7 Q 268 18 292 7 Q 316 18 341 7 Q 365 18 390 7" fill="none" stroke="#FFC21A" stroke-width="2.5"/><use href="#k-tg" x="24" y="7"/><use href="#k-tg" x="72" y="7"/><use href="#k-tg" x="121" y="7"/><use href="#k-tg" x="170" y="7"/><use href="#k-tg" x="219" y="7"/><use href="#k-tg" x="268" y="7"/><use href="#k-tg" x="316" y="7"/><use href="#k-tg" x="365" y="7"/></svg>`;

export function Scallop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -bottom-px h-[27px]"
      style={{
        backgroundImage: "radial-gradient(circle at 13px 27px, #fff6e9 13px, transparent 13.5px), linear-gradient(#fff6e9, #fff6e9)",
        backgroundSize: "26px 27px, 100% 1px",
        backgroundPosition: "0 0, 0 100%",
        backgroundRepeat: "repeat-x, no-repeat",
      }}
    />
  );
}

export function Band({
  title,
  subtitle,
  left,
  right,
  children,
  as: Tag = "header",
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
  as?: "header" | "section";
}) {
  return (
    <Tag className="relative flex-none bg-plum pb-[34px] text-cream">
      <div dangerouslySetInnerHTML={{ __html: TORAN }} />
      <div className={`flex items-center gap-1.5 pt-0.5 pr-4 ${left ? "pl-2" : "pl-5"}`}>
        {left}
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="text-[23px] leading-[28px] font-extrabold">{typeof title === "string" ? <T>{title}</T> : title}</h1>
          {subtitle && <span className="text-sm leading-5 font-medium text-blush">{subtitle}</span>}
        </div>
        {right}
      </div>
      {children}
      <Scallop />
    </Tag>
  );
}
