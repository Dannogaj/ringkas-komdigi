// Validasi URL dipakai bersama oleh browser (cek cepat) dan server (penegakan).
// Server masih memeriksa IP hasil DNS di lib/safe-fetch.ts.

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };

const INTERNAL_SUFFIX = /\.(localhost|local|internal|lan|home|intranet|arpa|test|invalid)$/;

/** Hanya nama domain publik. Alamat IP langsung dan nama jaringan lokal ditolak. */
export function isPublicHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (host.startsWith("[") || /^[\d.]+$/.test(host)) return false; // IPv6 / IPv4 literal
  return host.includes(".") && !INTERNAL_SUFFIX.test(host);
}

export function checkUrl(input: string): UrlCheck {
  const raw = input.trim();
  if (!raw) return { ok: false, reason: "Masukkan URL artikel terlebih dahulu." };
  if (raw.length > 2048) return { ok: false, reason: "URL terlalu panjang." };
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : "https://" + raw);
  } catch {
    return { ok: false, reason: "Format URL tidak valid." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return { ok: false, reason: "Hanya tautan http/https yang diizinkan." };
  if (url.username || url.password) return { ok: false, reason: "URL tidak boleh memuat nama pengguna atau sandi." };
  if (url.port) return { ok: false, reason: "URL dengan port khusus tidak diizinkan." };
  if (!isPublicHostname(url.hostname))
    return { ok: false, reason: "Gunakan alamat situs publik. Alamat IP dan jaringan lokal tidak diizinkan." };
  url.protocol = "https:";
  url.hash = "";
  return { ok: true, url };
}
