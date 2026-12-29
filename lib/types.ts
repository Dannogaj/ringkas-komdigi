export const STYLES = ["5w1h", "poin", "dampak"] as const;
export type SummaryStyle = (typeof STYLES)[number];

export const STYLE_LABEL: Record<SummaryStyle, string> = {
  "5w1h": "Ringkasan Standar 5W+1H",
  poin: "Poin-Poin Utama",
  dampak: "Analisis Dampak",
};

export const MIN_TEXT = 200;
export const MAX_TEXT = 30000;

export type Section = { heading: string; text: string; points: string[] };

export type Summary = {
  title: string;
  releaseDate: string;
  style: SummaryStyle;
  sections: Section[];
  sourceUrl: string | null;
  /** Nama file bila ringkasan berasal dari unggahan. */
  sourceName?: string;
  originalMinutes: number;
  summaryMinutes: number;
  savedMinutes: number;
  truncated: boolean;
  createdAt: string;
  /** Teks sumber, dipakai fitur tanya jawab. Tidak ada pada riwayat lama. */
  articleText?: string;
};

export const MIN_QUESTION = 5;
export const MAX_QUESTION = 300;

/** found: false berarti jawabannya memang tidak ada di artikel. quote: kutipan pendukung dari artikel. */
export type Answer = { found: boolean; answer: string; quote: string };
