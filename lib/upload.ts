// Aturan file dipakai bersama oleh browser (cek cepat) dan server (penegakan).
// Vercel menolak body di atas 4,5 MB, jadi batasnya dibuat 4 MB.
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const ACCEPT = ".pdf,.docx";

export type FileKind = "pdf" | "docx";
export type FileCheck = { ok: true; kind: FileKind } | { ok: false; reason: string };

export function checkFile(name: string, size: number): FileCheck {
  const ext = /\.([a-z0-9]+)$/i.exec(name.trim())?.[1]?.toLowerCase();
  if (ext === "doc") return { ok: false, reason: "Format .doc lama belum didukung. Simpan ulang sebagai .docx atau PDF." };
  if (ext !== "pdf" && ext !== "docx") return { ok: false, reason: "Hanya file PDF (.pdf) dan Word (.docx) yang didukung." };
  if (size === 0) return { ok: false, reason: "File kosong." };
  if (size > MAX_FILE_BYTES) return { ok: false, reason: "Ukuran file maksimal 4 MB." };
  return { ok: true, kind: ext };
}

/** Nama file untuk ditampilkan: tanpa folder dan karakter kontrol, maksimal 120 karakter. */
export function safeFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  return base.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(-120);
}

/** Memeriksa isi file, bukan hanya namanya: file .exe yang diganti nama menjadi .pdf tetap ditolak. */
export function hasSignature(bytes: Uint8Array, kind: FileKind): boolean {
  const starts = (sig: number[]) => sig.every((b, i) => bytes[i] === b);
  return kind === "pdf"
    ? starts([0x25, 0x50, 0x44, 0x46, 0x2d]) // %PDF-
    : starts([0x50, 0x4b, 0x03, 0x04]); // ZIP, wadah file .docx
}
