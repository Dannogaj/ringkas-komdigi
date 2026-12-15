import { checkUrl } from "./domain.ts";
import { AppError } from "./errors.ts";
import { extractArticle, komdigiApiUrl, parseKomdigiApi, type Article } from "./extract.ts";
import { fetchArticleHtml, safeFetch } from "./safe-fetch.ts";
import { MIN_TEXT } from "./types.ts";

export async function loadArticle(input: string): Promise<Article & { sourceUrl: string }> {
  const check = checkUrl(input);
  if (!check.ok) throw new AppError("INVALID_URL", check.reason);

  const api = komdigiApiUrl(check.url.toString());
  let blocked = false;
  if (api) {
    try {
      const article = parseKomdigiApi((await safeFetch(api, /application\/json/i)).body);
      if (article && article.text.length >= MIN_TEXT) return { ...article, sourceUrl: check.url.toString() };
    } catch (e) { blocked = e instanceof AppError && e.code === "UPSTREAM_BLOCKED"; /* lanjut ke HTML halaman */ }
  }

  const { html, finalUrl } = await fetchArticleHtml(check.url.toString());
  const article = extractArticle(html, finalUrl);
  if (article.text.length < MIN_TEXT) {
    if (blocked)
      throw new AppError("UPSTREAM_BLOCKED", "Portal Komdigi menolak pengambilan otomatis artikel ini (HTTP 403). Buka artikelnya di browser, salin isinya, lalu tempel di tab Tempel Teks Manual.", 502);
    throw new AppError("NO_CONTENT", "Teks artikel tidak berhasil diekstrak dari halaman ini. Salin isinya ke tab Tempel Teks Manual.", 422);
  }
  return { ...article, sourceUrl: finalUrl };
}
