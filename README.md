# Ringkas Artikel

Website peringkas artikel, berita, dan siaran pers dari situs publik mana pun.
Next.js (App Router) · Tailwind CSS 4 · Lucide · Gemini API.

## Dengarkan ringkasan

Tombol **Dengarkan** di kartu hasil membacakan ringkasan dengan Web Speech API bawaan browser: gratis,
tanpa kuota Gemini. Bagian yang dibaca disorot, bisa dijeda, dan kecepatannya bisa diatur. Suara mengikuti
yang terpasang di perangkat; bila suara Indonesia tidak ada, muncul pemberitahuan.

## Menjalankan

Butuh Node.js 22.18 atau lebih baru.

```bash
npm install
cp .env.example .env.local   # isi GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

Produksi: `npm run build && npm start`. Uji: `npm test`.

## Deploy (Vercel)

1. Unggah folder ini ke repositori GitHub, lalu impor di Vercel.
2. Tambahkan variabel `GEMINI_API_KEY` dan `TRUST_PROXY=true`.

## API

`POST /api/summarize`

```json
{ "mode": "url", "url": "https://www.komdigi.go.id/...", "style": "5w1h" }
{ "mode": "text", "title": "opsional", "text": "isi artikel...", "style": "poin" }
```

`style`: `5w1h`, `poin`, atau `dampak`. Galat: `{ "error": { "code", "message" } }`.

`POST /api/extract` membaca file PDF atau Word (.docx), maksimal 4 MB. Body berisi file mentah dan
header `X-File-Name` berisi nama file (URL-encoded). Hasil: `{ "title", "text", "truncated" }`.

`POST /api/ask` menjawab pertanyaan (5-300 karakter) hanya dari teks artikel yang dikirim:

```json
{ "title": "judul", "text": "isi artikel...", "question": "Berapa targetnya?" }
```

Hasil: `{ "found", "answer", "quote" }`. `quote` dikosongkan server bila tidak benar-benar ada di artikel.

## Keamanan

- Hanya nama domain publik (alamat IP dan jaringan lokal ditolak); kredensial di URL dan port khusus ditolak; `http` dinaikkan ke `https`.
- IP hasil DNS diperiksa pada saat koneksi (anti DNS rebinding); alamat privat/loopback ditolak.
- Setiap redirect divalidasi ulang (maks. 4). Batas waktu 12 detik, batas ukuran 3 MB, hanya HTML.
- API key hanya di server. Isi artikel diperlakukan sebagai data pada prompt.
- File unggahan: jenis, ukuran, dan signature isinya diperiksa; isi .docx dibatasi setelah diekstrak
  (anti zip bomb); PDF dibatasi 100 halaman dan 20 detik. File tidak disimpan.
- Rate limit di memori. Tanpa `TRUST_PROXY=true`, hanya batas total server yang berlaku.
  Untuk trafik publik, gunakan rate limit di tingkat platform atau Redis.

## Batasan

Untuk URL `/berita/{kategori}/detail/{slug}`, server lebih dulu mencoba API konten
`web.komdigi.go.id` (tidak resmi, belum diuji langsung), lalu HTML halaman.

PDF hasil pindai (gambar) belum dapat dibaca karena tidak ada OCR. Format `.doc` lama tidak didukung.

Ekstraksi teks bersifat heuristik. Bila portal merender isi lewat JavaScript atau memblokir server,
pengguna diarahkan ke tab **Tempel Teks Manual**.

## Struktur

- `app/api/summarize/route.ts` — endpoint ringkasan
- `app/api/ask/route.ts` — endpoint tanya jawab (prompt ada di `lib/ask.ts`)
- `app/api/extract/route.ts` — endpoint pembaca file (`lib/upload.ts`, `lib/document.ts`)
- `lib/` — validasi URL, fetch aman, ekstraksi, Gemini (System Prompt ada di `lib/gemini.ts`)
- `components/` — antarmuka

Catatan: karena URL apa pun diterima, pasang rate limit yang ketat sebelum website dibuka untuk publik.
