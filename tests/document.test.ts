import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { readDocx, readPdf } from "../lib/document.ts";

const docx = (body: string, title = "") => zipSync({
  "[Content_Types].xml": strToU8("<Types/>"),
  "word/document.xml": strToU8(`<?xml version="1.0"?><w:document xmlns:w="w" xmlns:mc="mc"><w:body>${body}</w:body></w:document>`),
  "docProps/core.xml": strToU8(`<cp:coreProperties xmlns:cp="cp" xmlns:dc="dc"><dc:title>${title}</dc:title></cp:coreProperties>`),
});

/** PDF minimal berisi satu baris teks per halaman. */
function pdf(lines: string[]): Uint8Array {
  const kids = lines.map((_, i) => `${4 + i * 2} 0 R`).join(" ");
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${kids}] /Count ${lines.length} >>`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  lines.forEach((line, i) => {
    const stream = `BT /F1 12 Tf 40 700 Td (${line}) Tj ET`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let out = "%PDF-1.4\n";
  const offsets = objects.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
  return Buffer.from(out + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
}

test("Word: paragraf, tab, judul, dan kotak teks", () => {
  const r = readDocx(docx(
    `<w:p><w:r><w:t>Kementerian</w:t><w:tab/><w:t>Komunikasi &amp; Digital</w:t></w:r></w:p>
     <w:p><w:r><w:delText>dihapus</w:delText></w:r></w:p>
     <w:p><w:r><w:t>Luar</w:t><w:txbx><w:p><w:r><w:t>Kotak</w:t></w:r></w:p></w:txbx></w:r></w:p>`, "Surat Edaran"));
  assert.equal(r.title, "Surat Edaran");
  assert.equal(r.text, "Kementerian Komunikasi & Digital\nLuar\nKotak");
});

test("Word: judul bawaan diabaikan, file rusak ditolak", () => {
  assert.equal(readDocx(docx("<w:p/>", "Microsoft Word - a.docx")).title, "");
  assert.throws(() => readDocx(Buffer.from("PK\x03\x04 rusak")), { code: "BAD_FILE" });
  assert.throws(() => readDocx(zipSync({ "lain.txt": strToU8("x") })), { code: "BAD_FILE" });
});

test("Word: isi yang mengembang terlalu besar ditolak", () => {
  const bomb = zipSync({ "word/document.xml": new Uint8Array(13 * 1024 * 1024) });
  assert.ok(bomb.length < 100_000);
  assert.throws(() => readDocx(bomb), { code: "TOO_LARGE" });
});

test("PDF: semua halaman terbaca", async () => {
  const r = await readPdf(pdf(["Halaman satu tentang konektivitas", "Halaman dua tentang talenta digital"]));
  assert.match(r.text, /konektivitas\nHalaman dua/);
  assert.equal(r.partial, false);
});

test("PDF rusak ditolak", async () => {
  await assert.rejects(readPdf(Buffer.from("%PDF-1.4 rusak")), { code: "BAD_FILE" });
});
