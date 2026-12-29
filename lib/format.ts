import { STYLE_LABEL, type Summary } from "./types.ts";

export function toPlainText(s: Summary): string {
  const body = s.sections
    .map((x) => [x.heading.toUpperCase(), x.text, ...x.points.map((p) => "• " + p)].filter(Boolean).join("\n"))
    .join("\n\n");
  return [
    s.title,
    `Tanggal rilis: ${s.releaseDate}`,
    `Gaya: ${STYLE_LABEL[s.style]}`,
    "",
    body,
    "",
    s.sourceUrl ? `Sumber: ${s.sourceUrl}` : s.sourceName ? `Sumber: file ${s.sourceName}` : "Sumber: teks yang ditempel manual",
    "Ringkasan dibuat oleh AI (bukan pernyataan resmi). Verifikasi dengan artikel asli.",
  ].join("\n");
}

export function whatsappUrl(s: Summary, max = 3500): string {
  let text = toPlainText(s);
  if (text.length > max) {
    const tail = "\n…(dipotong)" + (s.sourceUrl ? `\nSumber: ${s.sourceUrl}` : "") + "\nRingkasan AI, bukan pernyataan resmi.";
    text = text.slice(0, Math.max(0, max - tail.length)) + tail;
  }
  // toWellFormed mencegah error bila pemotongan membelah karakter surrogate.
  return "https://wa.me/?text=" + encodeURIComponent((text as any).toWellFormed?.() ?? text);
}

export const fileName = (s: Summary) =>
  "ringkasan-" + (s.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "artikel") + ".txt";
