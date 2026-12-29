import * as cheerio from "cheerio";
import { unzipSync } from "fflate";
import { AppError } from "./errors.ts";

export type DocumentText = { title: string; text: string };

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
