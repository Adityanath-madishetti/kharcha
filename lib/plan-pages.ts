// The screens the Plan assistant may open, and how to link to them. The same
// list is checked on the server (the tool) and in the browser (before
// navigating), so the model can never send the user anywhere else.

export const PAGES = {
  home: "Home",
  spending: "All spending",
  bill: "The bill",
  analysis: "Analysis",
  knows: "Knows you",
  add: "Add an expense",
  check: "Check a monthly bill",
} as const;
export type PageKey = keyof typeof PAGES;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function pageHref(page: PageKey, o: { search?: string | null; billId?: string | null } = {}): string | null {
  if (page === "home") return "/";
  if (page === "spending") return o.search ? `/spending?q=${encodeURIComponent(o.search.slice(0, 60))}` : "/spending";
  if (page === "bill") return o.billId && UUID.test(o.billId) ? `/bills/${o.billId}` : null;
  if (page === "analysis") return "/analysis";
  if (page === "knows") return "/knows";
  if (page === "add") return "/add";
  if (page === "check") return "/check";
  return null;
}

// In the browser: only an app path the list above can produce.
export function safeAppHref(href: unknown): string | null {
  if (typeof href !== "string") return null;
  if (/^\/(spending(\?q=[^&#]*)?|analysis|knows|add|check)?$/.test(href)) return href;
  if (/^\/bills\/[0-9a-f-]{36}$/i.test(href)) return href;
  return null;
}
