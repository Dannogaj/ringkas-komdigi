import { readDocx, readPdf } from "@/lib/document.ts";
import { AppError } from "@/lib/errors.ts";
import { enforceRateLimit, errorResponse, readBytes } from "@/lib/request.ts";
import { MAX_TEXT, MIN_TEXT } from "@/lib/types.ts";
import { checkFile, hasSignature, MAX_FILE_BYTES, safeFileName } from "@/lib/upload.ts";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Body adalah isi file mentah; namanya dikirim di header X-File-Name. File tidak pernah disimpan ke disk. */
export async function POST(req: Request) {
  try {
    enforceRateLimit(req);
    let name = "";
    try { name = safeFileName(decodeURIComponent(req.headers.get("x-file-name") ?? "")); } catch { /* nama rusak ditolak di bawah */ }
    const early = checkFile(name, Number(req.headers.get("content-length")) || 1);
    if (!early.ok) throw new AppError("BAD_FILE", early.reason, 415);

    const bytes = await readBytes(req, MAX_FILE_BYTES, "Ukuran file maksimal 4 MB.");
    const check = checkFile(name, bytes.length);
    if (!check.ok) throw new AppError("BAD_FILE", check.reason, 415);
    if (!hasSignature(bytes, check.kind))
      throw new AppError("BAD_FILE", "Isi file tidak sesuai dengan jenisnya. Pastikan file benar-benar PDF atau Word.", 415);

    const doc = check.kind === "pdf" ? await readPdf(bytes) : readDocx(bytes);
    if (doc.text.length < MIN_TEXT)
      throw new AppError("NO_CONTENT", "Teks di dalam file terlalu sedikit. Jika file hasil pindai (scan), teksnya tidak dapat dibaca.", 422);
    return Response.json(
      { title: doc.title, text: doc.text.slice(0, MAX_TEXT), truncated: doc.partial || doc.text.length > MAX_TEXT },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
