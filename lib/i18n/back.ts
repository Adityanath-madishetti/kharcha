// Where the language picker returns to: a path inside the app only, so the
// link can't be used to send someone to another site.
export function backTo(v: unknown): string {
  if (typeof v !== "string" || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\") || v.length > 200) return "/";
  return v;
}
