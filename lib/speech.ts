import type { Summary } from "./types.ts";

/** Satu potongan yang dibacakan. section: indeks bagian ringkasan, atau -1 untuk judul. */
export type Chunk = { text: string; section: number };

// Chrome dapat berhenti di tengah kalimat bila satu ucapan lebih dari ±15 detik.
const MAX_CHUNK = 180;

function split(text: string): string[] {
  const out: string[] = [];
  for (const sentence of text.replace(/\s+/g, " ").trim().split(/(?<=[.!?;:])\s+/)) {
    let line = "";
    for (const word of sentence.split(" ")) {
      if (line && line.length + word.length + 1 > MAX_CHUNK) { out.push(line); line = ""; }
      line = line ? line + " " + word : word;
    }
    if (line) out.push(line);
  }
  return out;
}

export function toChunks(s: Pick<Summary, "title" | "sections">): Chunk[] {
  const chunks = split(s.title).map((text) => ({ text, section: -1 }));
  s.sections.forEach((x, section) => {
    for (const part of [x.heading, x.text, ...x.points]) for (const text of split(part)) chunks.push({ text, section });
  });
  return chunks;
}

type Voice = { lang: string; localService: boolean };

/** Suara Indonesia; yang terpasang di perangkat didahulukan karena bisa dipakai tanpa internet. */
export function pickVoice<V extends Voice>(voices: readonly V[]): V | null {
  const indonesian = voices.filter((v) => /^(id|in)([-_]|$)/i.test(v.lang)); // "in" adalah kode lama di Android
  return indonesian.find((v) => v.localService) ?? indonesian[0] ?? null;
}
