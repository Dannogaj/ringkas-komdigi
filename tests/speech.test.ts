import assert from "node:assert/strict";
import { test } from "node:test";
import { pickVoice, toChunks } from "../lib/speech.ts";

test("ringkasan dipecah per kalimat beserta indeks bagiannya", () => {
  const chunks = toChunks({
    title: "Judul berita",
    sections: [{ heading: "Apa", text: "Kalimat satu. Kalimat dua!", points: [] }, { heading: "", text: "", points: ["Butir pertama"] }],
  });
  assert.deepEqual(chunks, [
    { text: "Judul berita", section: -1 }, { text: "Apa", section: 0 }, { text: "Kalimat satu.", section: 0 },
    { text: "Kalimat dua!", section: 0 }, { text: "Butir pertama", section: 1 },
  ]);
});

test("kalimat panjang dipotong tanpa kehilangan kata", () => {
  const text = Array.from({ length: 120 }, (_, i) => "kata" + i).join(" ");
  const chunks = toChunks({ title: "", sections: [{ heading: "", text, points: [] }] });
  assert.ok(chunks.length > 1 && chunks.every((c) => c.text.length <= 180));
  assert.equal(chunks.map((c) => c.text).join(" "), text);
});

test("angka desimal dan ribuan tidak terpotong", () => {
  assert.equal(toChunks({ title: "Nilai 74,2 persen dari 600.961 peserta", sections: [] }).length, 1);
});

test("pemilihan suara", () => {
  const v = (lang: string, localService: boolean) => ({ lang, localService });
  assert.equal(pickVoice([v("en-US", true), v("id-ID", false), v("id_ID", true)])?.lang, "id_ID");
  assert.equal(pickVoice([v("in-ID", false)])?.lang, "in-ID");
  assert.equal(pickVoice([v("en-US", true), v("it-IT", true)]), null);
});
