import assert from "node:assert/strict";
import { test } from "node:test";
import { checkFile, hasSignature, MAX_FILE_BYTES, safeFileName } from "../lib/upload.ts";

test("jenis dan ukuran file", () => {
  assert.deepEqual(checkFile("Siaran Pers.PDF", 10), { ok: true, kind: "pdf" });
  assert.deepEqual(checkFile("surat.docx", MAX_FILE_BYTES), { ok: true, kind: "docx" });
  for (const [name, size] of [["a.exe", 10], ["a.pdf.exe", 10], ["pdf", 10], ["a.doc", 10], ["a.pdf", 0], ["a.pdf", MAX_FILE_BYTES + 1]] as const)
    assert.equal(checkFile(name, size).ok, false, name);
});

test("isi file harus cocok dengan jenisnya", () => {
  const pdf = Buffer.from("%PDF-1.7"), zip = Buffer.from([0x50, 0x4b, 3, 4]), exe = Buffer.from("MZ......");
  assert.equal(hasSignature(pdf, "pdf"), true);
  assert.equal(hasSignature(zip, "docx"), true);
  assert.equal(hasSignature(exe, "pdf"), false);
  assert.equal(hasSignature(pdf, "docx"), false);
});

test("nama file dibersihkan", () => {
  assert.equal(safeFileName("C:\\data\\..\\surat.pdf"), "surat.pdf");
  assert.equal(safeFileName("../../etc/a\u202efdp.docx"), "afdp.docx");
});
