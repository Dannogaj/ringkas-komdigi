import * as cheerio from "cheerio";

export type Article = { title: string; date: string; text: string };

const MONTHS = "Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember";
const DATE_RE = new RegExp(`\\b([0-3]?\\d)\\s+(${MONTHS})\\s+(20\\d{2})\\b`, "i");

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

function formatIso(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}

function readJsonLd($: cheerio.CheerioAPI) {
  const found = { title: "", date: "", body: "" };
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).text());
      const nodes = [data].flat().flatMap((n) => n?.["@graph"] ?? n);
      for (const n of nodes) {
        if (!/Article|NewsArticle|BlogPosting/.test(String(n?.["@type"]))) continue;
        found.title ||= String(n.headline ?? "");
        found.date ||= String(n.datePublished ?? "");
        found.body ||= String(n.articleBody ?? "");
      }
    } catch { /* JSON-LD rusak diabaikan */ }
  });
  return found;
}

/** Pilih judul yang paling cocok dengan slug URL; judul meta portal sering generik. */
function pickTitle($: cheerio.CheerioAPI, url: string, extra: string[]): string {
  const slug = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
  const words = slug.toLowerCase().split(/[-_]+/).filter((w) => w.length > 2);
  const candidates = [
    ...extra,
    $('meta[property="og:title"]').attr("content") ?? "",
    ...$("h1, h2, h3").map((_, el) => $(el).text()).get(),
    $("title").text(),
  ].map(clean).filter((t) => t.length > 8 && t.length < 300);
  const score = (t: string) => words.filter((w) => t.toLowerCase().includes(w)).length;
  let best = candidates[0] ?? "Artikel tanpa judul";
  for (const c of candidates) if (score(c) > score(best)) best = c;
  return best;
}

export function extractArticle(html: string, url: string): Article {
  const $ = cheerio.load(html);
  const ld = readJsonLd($);
  const title = pickTitle($, url, [ld.title]);

  const metaDate =
    ld.date ||
    $('meta[property="article:published_time"]').attr("content") ||
    $("time[datetime]").first().attr("datetime") || "";

  $("script, style, noscript, template, svg, iframe, nav, header, footer, aside, button").remove();
  $('[class*="related" i], [class*="terkait" i], [class*="sidebar" i], [class*="share" i], [class*="comment" i], [class*="breadcrumb" i]')
    .not("body, html, main, article").remove();
  // Daftar pustaka, catatan kaki, dan kotak navigasi bukan isi artikel.
  $('.references, .reflist, .refbegin, .navbox, .infobox, .toc, sup.reference, .mw-editsection').remove();
  $("br").replaceWith("\n");

  // Beri jarak antar elemen agar teks yang bersebelahan tidak menempel.
  const spaced = cheerio.load(($("body").html() ?? "").replace(/</g, " <"));
  const pageText = clean(spaced("body").text());
  const titleAt = pageText.indexOf(title);
  const nearTitle = titleAt >= 0 ? pageText.slice(titleAt, titleAt + 600) : pageText;
  const found = (nearTitle.match(DATE_RE) ?? pageText.match(DATE_RE))?.[0];
  const date = (metaDate && formatIso(metaDate)) || found || "Tidak tercantum";

  // Skor tiap wadah berdasarkan panjang paragraf yang dimilikinya langsung.
  const scores = new Map<ReturnType<typeof $>[number], number>();
  $("p, li").each((_, el) => {
    const length = clean($(el).text()).length;
    const parent = $(el).parent()[0];
    // Butir daftar diberi bobot kecil agar daftar panjang tidak mengalahkan paragraf isi.
    const weight = el.tagName === "p" ? 1 : 0.2;
    if (parent && length > 40) scores.set(parent, (scores.get(parent) ?? 0) + length * weight);
  });
  const best = [...scores.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  const blocksOf = (root: ReturnType<typeof $>) => {
    root.find("p, li, h2, h3, h4, blockquote, div").each((_, el) => { $(el).append("\n"); });
    return root.text().split("\n").map(clean).filter(Boolean).join("\n");
  };

  let text = best ? blocksOf($(best)) : "";
  if (text.length < 400) {
    const fallback = $("article").first().length ? $("article").first() : $("main").first();
    if (fallback.length) {
      const t = blocksOf(fallback);
      if (t.length > text.length) text = t;
    }
  }
  if (ld.body.length > text.length) text = clean(cheerio.load(ld.body).text());

  return { title, date, text };
}

/**
 * Halaman www.komdigi.go.id diduga dirender di browser, dengan isi dari API konten
 * web.komdigi.go.id. API ini bukan kontrak resmi; bila gagal, HTML halaman tetap dicoba.
 */
export function komdigiApiUrl(input: string): string | null {
  let url: URL;
  try { url = new URL(input); } catch { return null; }
  if (!/^(www\.)?(komdigi|kominfo)\.go\.id$/.test(url.hostname)) return null;
  const m = url.pathname.match(/^\/berita\/([a-z0-9-]+)\/detail\/([a-z0-9-]+)\/?$/i);
  return m ? `https://web.komdigi.go.id/api/v1/content/detail/${m[1]}/${m[2]}` : null;
}

export function parseKomdigiApi(json: string): Article | null {
  try {
    const data = JSON.parse(json)?.data;
    if (typeof data?.title !== "string" || typeof data?.body !== "string") return null;
    const $ = cheerio.load(data.body);
    $("script, style, iframe, figure").remove();
    $("br").replaceWith("\n");
    $("p, li, div, h2, h3, h4, blockquote").append("\n");
    const text = $("body").text().split("\n").map(clean).filter(Boolean).join("\n");
    const date = typeof data.published_at === "string" ? formatIso(data.published_at.slice(0, 10)) : "";
    return { title: clean(data.title), date: date || "Tidak tercantum", text };
  } catch {
    return null;
  }
}
