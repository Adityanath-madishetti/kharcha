// Run one real Doc AI extraction against a local image and print the result.
//
//   npm run try:docai -- path/to/receipt.png [basic|advanced] [expected-total]
//
// With an expected total it reports whether the extracted total matches, so a
// sample can be scored rather than eyeballed.

import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import { extractReceipt } from "../lib/sarvam/docai";
import { safeErrorMessage } from "../lib/sarvam/client";

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

async function main() {
  const [path, modeArg, expectedArg] = process.argv.slice(2);
  if (!path) {
    console.error("usage: npm run try:docai -- <image> [basic|advanced] [expected-total]");
    process.exit(2);
  }
  const mode = modeArg === "advanced" ? "advanced" : "basic";
  const contentType = MIME[extname(path).toLowerCase()];
  if (!contentType) throw new Error(`unsupported file type: ${extname(path)}`);

  const data = new Uint8Array(await readFile(path));
  const out = await extractReceipt(data, { filename: basename(path), contentType, mode });

  console.log(`job ${out.jobId}: ${out.status} in ${(out.elapsedMs / 1000).toFixed(1)}s (${mode})`);
  console.log(JSON.stringify(out.receipt, null, 2));

  if (expectedArg) {
    const expected = Number(expectedArg);
    const got = out.receipt.total;
    const itemsSum = (out.receipt.items ?? []).reduce((s, i) => s + (i.amount ?? 0), 0);
    console.log(`\nexpected total ${expected} · extracted ${got ?? "none"} → ${got === expected ? "MATCH" : "MISMATCH"}`);
    console.log(`line items sum to ${itemsSum}`);
  }
}

main().catch((e) => {
  console.error("FAILED:", safeErrorMessage(e));
  process.exit(1);
});
