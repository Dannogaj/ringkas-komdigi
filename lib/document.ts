import * as cheerio from "cheerio";
import { unzipSync } from "fflate";
import { getDocumentProxy } from "unpdf";
import { AppError } from "./errors.ts";
import { MAX_TEXT } from "./types.ts";

/** partial: dokumen lebih panjang dari yang sempat dibaca. */
export type DocumentText = { title: string; text: string; partial: boolean };

const MAX_PAGES = 100;
const PDF_TIMEOUT_MS = 20_000;
const MAX_XML_BYTES = 12 * 1024 * 1024;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
// Judul bawaan aplikasi seperti "Microsoft Word - surat.docx" tidak berguna.
const cleanTitle = (s: unknown) => (typeof s === "string" && !/^(microsoft word|untitled|document\d*$|dokumen\d*$)/i.test(s.trim()) ? clean(s).slice(0, 300) : "");
const damaged = () => new AppError("BAD_FILE", "File rusak atau tidak dapat dibaca.", 422);

/** Teks .docx diambil dari word/document.xml; gambar dan makro di dalam file tidak pernah dibuka. */
export function readDocx(bytes: Uint8Array): DocumentText {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        if (f.name !== "word/document.xml" && f.name !== "docProps/core.xml") return false;
        // Ukuran setelah diekstrak diperiksa lebih dulu (anti "zip bomb").
        if (f.originalSize > MAX_XML_BYTES) throw new AppError("TOO_LARGE", "Isi dokumen terlalu besar untuk diproses.", 413);
        return true;
      },
    });
  } catch (e) {
    throw e instanceof AppError ? e : damaged();
  }
  const main = files["word/document.xml"];
  if (!main) throw damaged();

  const $ = cheerio.load(Buffer.from(main).toString("utf8"), { xml: true });
  $("mc\\:Fallback").remove(); // salinan kotak teks untuk Word versi lama
  $("w\\:tab, w\\:br, w\\:cr").replaceWith("<w:t> </w:t>");
  const text = $("w\\:p").map((_, p) =>
    // Paragraf di dalam kotak teks dibaca sebagai paragrafnya sendiri, tidak dua kali.
    clean($(p).find("w\\:t").filter((_, t) => $(t).closest("w\\:p")[0] === p).text()),
  ).get().filter(Boolean).join("\n");

  const core = files["docProps/core.xml"];
  const title = core ? cleanTitle(cheerio.load(Buffer.from(core).toString("utf8"), { xml: true })("dc\\:title").first().text()) : "";
  return { title, text, partial: false };
}

/** Halaman dibaca satu per satu dan berhenti begitu teks sudah cukup atau waktunya habis. */
export async function readPdf(bytes: Uint8Array): Promise<DocumentText> {
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    // Disalin karena PDF.js mengambil alih buffer yang diberikan.
    pdf = await getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 });
  } catch (e) {
    if ((e as Error)?.name === "PasswordException")
      throw new AppError("FILE_LOCKED", "PDF dilindungi kata sandi. Hapus kata sandinya lalu unggah lagi.", 422);
    throw damaged();
  }
  try {
    const deadline = Date.now() + PDF_TIMEOUT_MS;
    let text = "";
    let read = 0;
    while (read < Math.min(pdf.numPages, MAX_PAGES) && text.length <= MAX_TEXT && Date.now() < deadline) {
      const page = await pdf.getPage(++read);
      const { items } = await page.getTextContent();
      const raw = items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("");
      text += raw.split("\n").map(clean).filter(Boolean).join("\n") + "\n";
    }
    const info = (await pdf.getMetadata().catch(() => null))?.info as { Title?: unknown } | undefined;
    return { title: cleanTitle(info?.Title), text: text.trim(), partial: read < pdf.numPages };
  } catch {
    throw damaged();
  } finally {
    await pdf.loadingTask.destroy();
  }
}
