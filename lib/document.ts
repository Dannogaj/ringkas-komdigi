import * as cheerio from "cheerio";
import { unzipSync } from "fflate";
import { getDocumentProxy } from "unpdf";
import { AppError } from "./errors.ts";
import { MAX_TEXT } from "./types.ts";

export type DocumentText = { title: string; text: string };

const MAX_PAGES = 100;
const PDF_TIMEOUT_MS = 20_000;
const MAX_XML_BYTES = 12 * 1024 * 1024;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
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
  $("w\\:tab, w\\:br, w\\:cr").replaceWith("<w:t> </w:t>");
  const text = $("w\\:p").map((_, p) => clean($(p).find("w\\:t").text())).get().filter(Boolean).join("\n");

  const core = files["docProps/core.xml"];
  const title = core ? clean(cheerio.load(Buffer.from(core).toString("utf8"), { xml: true })("dc\\:title").first().text()) : "";
  return { title, text };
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
    for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES) && text.length <= MAX_TEXT && Date.now() < deadline; n++) {
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      const raw = items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("");
      text += raw.split("\n").map(clean).filter(Boolean).join("\n") + "\n";
    }
    const info = (await pdf.getMetadata().catch(() => null))?.info as { Title?: unknown } | undefined;
    return { title: typeof info?.Title === "string" ? clean(info.Title) : "", text: text.trim() };
  } catch {
    throw damaged();
  } finally {
    await pdf.loadingTask.destroy();
  }
}
