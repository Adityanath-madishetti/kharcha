// Checks an uploaded file by its bytes, not the type the browser claims:
// Doc AI charges per page, so a PDF labelled as a photo, or a 500-page PDF,
// must never reach it.

export type Sniffed = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

export function sniffType(b: Uint8Array): Sniffed | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "image/webp";
  if (b.length >= 5 && ascii(b, 0, 5) === "%PDF-") return "application/pdf";
  return null;
}

// Pages in a PDF, counted from its page objects ("/Type /Page", not "/Pages").
// Compressed object streams can hide them, so an unreadable count is treated
// as too many by the caller.
export function pdfPages(b: Uint8Array): number {
  const text = new TextDecoder("latin1").decode(b);
  return (text.match(/\/Type\s*\/Page(?![a-zA-Z])/g) ?? []).length;
}

// One check for both Doc AI routes. Returns the real type, or the message to show.
export function checkUpload(b: Uint8Array, maxPages: number): { type: Sniffed } | { error: string; status: number; reason: "type" | "pages" } {
  const type = sniffType(b);
  if (!type) return { error: "Upload a photo (JPEG, PNG, WebP) or a PDF.", status: 415, reason: "type" };
  if (type === "application/pdf") {
    const pages = pdfPages(b);
    if (pages < 1 || pages > maxPages) {
      return { error: `Upload a PDF of at most ${maxPages} page${maxPages === 1 ? "" : "s"}, or a photo of the bill.`, status: 413, reason: "pages" };
    }
  }
  return { type };
}

function ascii(b: Uint8Array, from: number, to: number) {
  return String.fromCharCode(...b.subarray(from, to));
}
