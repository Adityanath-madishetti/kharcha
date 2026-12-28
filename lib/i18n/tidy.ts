// Cleans one machine translation of a UI label: no wrapping quotes, no full
// stop or danda the English didn't have, single spaces.
export function tidy(en: string, translated: string): string {
  let t = translated.replace(/\s+/g, " ").trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
  if (!/[.?!]$/.test(en)) t = t.replace(/[.।॥]+$/u, "").trim();
  return t;
}
