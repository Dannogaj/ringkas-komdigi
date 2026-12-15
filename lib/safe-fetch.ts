import dns from "node:dns";
import https from "node:https";
import type { IncomingMessage } from "node:http";
import type { LookupFunction } from "node:net";
import zlib from "node:zlib";
import type { Readable } from "node:stream";
import ipaddr from "ipaddr.js";
import { checkUrl } from "./domain.ts";
import { AppError } from "./errors.ts";

const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 12_000;

/** Hanya alamat unicast publik. Loopback, privat, link-local, CGNAT, dsb. ditolak. */
export function isPublicIp(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  // process() mengubah IPv4-mapped IPv6 (::ffff:127.0.0.1) menjadi IPv4.
  return ipaddr.process(address).range() === "unicast";
}

// Validasi dilakukan di dalam lookup milik koneksi itu sendiri, sehingga IP yang
// diperiksa sama dengan IP yang dihubungi (mencegah DNS rebinding).
const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true, family: options.family ?? 0 }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    if (!addresses.length || addresses.some((a) => !isPublicIp(a.address)))
      return callback(new AppError("BLOCKED_ADDRESS", "Alamat tujuan tidak diizinkan.", 403), "", 4);
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

function request(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        lookup: guardedLookup,
        agent: false,
        signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; RingkasKomdigi/1.0)",
          Accept: "text/html,application/xhtml+xml,application/json",
          "Accept-Language": "id-ID,id;q=0.9",
          "Accept-Encoding": "gzip, br, deflate",
        },
      },
      resolve,
    );
    req.on("error", reject);
  });
}

async function readBody(res: IncomingMessage): Promise<string> {
  const encoding = res.headers["content-encoding"];
  let stream: Readable = res;
  const decoder =
    encoding === "gzip" ? zlib.createGunzip()
    : encoding === "br" ? zlib.createBrotliDecompress()
    : encoding === "deflate" ? zlib.createInflate()
    : null;
  if (decoder) {
    res.on("error", (e) => decoder.destroy(e));
    stream = res.pipe(decoder);
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length; // dihitung setelah dekompresi (anti "zip bomb")
    if (size > MAX_BYTES) {
      res.destroy();
      throw new AppError("TOO_LARGE", "Halaman terlalu besar untuk diproses. Gunakan tab Tempel Teks Manual.", 413);
    }
    chunks.push(chunk as Buffer);
  }
  const charset = /charset=["']?([\w-]+)/i.exec(res.headers["content-type"] ?? "")?.[1];
  try { return new TextDecoder(charset || "utf-8").decode(Buffer.concat(chunks)); }
  catch { return Buffer.concat(chunks).toString("utf8"); }
}

const HTML_TYPE = /text\/html|application\/xhtml/i;

export async function fetchArticleHtml(input: string): Promise<{ html: string; finalUrl: string }> {
  const { body, finalUrl } = await safeFetch(input, HTML_TYPE);
  return { html: body, finalUrl };
}

export async function safeFetch(input: string, accept: RegExp): Promise<{ body: string; finalUrl: string }> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let next = input;
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      // Setiap lompatan redirect divalidasi ulang.
      const check = checkUrl(next);
      if (!check.ok) throw new AppError("INVALID_URL", hop ? "Halaman mengalihkan ke alamat yang tidak diizinkan." : check.reason, hop ? 403 : 400);
      const res = await request(check.url, signal);
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.destroy();
        next = new URL(res.headers.location, check.url).toString();
        continue;
      }
      if (status !== 200) {
        res.destroy();
        if (status === 404) throw new AppError("NOT_FOUND", "Artikel tidak ditemukan (404). Periksa kembali tautannya.", 404);
        throw new AppError("UPSTREAM_BLOCKED", `Situs menolak pengambilan otomatis (HTTP ${status}). Salin isi artikel ke tab Tempel Teks Manual.`, 502);
      }
      if (!accept.test(res.headers["content-type"] ?? "")) {
        res.destroy();
        throw new AppError("NOT_HTML", "Tautan bukan halaman artikel (misalnya PDF). Gunakan tab Tempel Teks Manual.", 415);
      }
      return { body: await readBody(res), finalUrl: check.url.toString() };
    }
    throw new AppError("TOO_MANY_REDIRECTS", "Terlalu banyak pengalihan halaman.", 502);
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (signal.aborted) throw new AppError("TIMEOUT", "Situs tidak merespons tepat waktu. Coba lagi atau gunakan tab Tempel Teks Manual.", 504);
    throw new AppError("FETCH_FAILED", "Halaman tidak dapat diakses (kemungkinan diblokir firewall atau situs sedang gangguan). Gunakan tab Tempel Teks Manual.", 502);
  }
}
