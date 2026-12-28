import { describe, expect, it } from "vitest";
import { checkUpload, pdfPages, sniffType } from "@/lib/file-check";

const bytes = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));
const pdf = (pages: number) =>
  bytes(`%PDF-1.4\n1 0 obj << /Type /Pages /Count ${pages} >> endobj\n` + Array.from({ length: pages }, (_, i) => `${i + 2} 0 obj << /Type /Page /Parent 1 0 R >> endobj\n`).join("") + "%%EOF");

describe("sniffType", () => {
  it("knows images and PDFs by their bytes", () => {
    expect(sniffType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]))).toBe("image/jpeg");
    expect(sniffType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(sniffType(bytes("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(sniffType(pdf(1))).toBe("application/pdf");
  });
  it("rejects anything else, whatever the browser claimed", () => {
    expect(sniffType(bytes("<html><script>"))).toBeNull();
    expect(sniffType(bytes("GIF89a"))).toBeNull();
    expect(sniffType(new Uint8Array([]))).toBeNull();
  });
});

describe("pdfPages", () => {
  it("counts page objects, not the page tree", () => {
    expect(pdfPages(pdf(1))).toBe(1);
    expect(pdfPages(pdf(3))).toBe(3);
    expect(pdfPages(bytes("%PDF-1.7\n<< /Type/Page >> << /Type /Page>>"))).toBe(2);
  });
});

describe("checkUpload", () => {
  it("lets photos and short PDFs through", () => {
    expect(checkUpload(new Uint8Array([0xff, 0xd8, 0xff, 0]), 2)).toEqual({ type: "image/jpeg" });
    expect(checkUpload(pdf(2), 2)).toEqual({ type: "application/pdf" });
  });
  it("stops long PDFs before they reach Doc AI, which bills per page", () => {
    const r = checkUpload(pdf(500), 2);
    expect(r).toMatchObject({ status: 413 });
    expect(checkUpload(pdf(2), 1)).toMatchObject({ status: 413 });
  });
  it("treats a PDF whose pages can't be counted as too long", () => {
    expect(checkUpload(bytes("%PDF-1.5\n(compressed object streams)"), 2)).toMatchObject({ status: 413 });
  });
  it("rejects a non-image even when labelled as one", () => {
    expect(checkUpload(bytes("MZ\x90\x00 an exe"), 2)).toMatchObject({ status: 415 });
  });
});
