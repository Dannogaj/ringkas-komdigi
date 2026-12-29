import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors.ts";
import { loadArticle } from "@/lib/article.ts";
import { summarize } from "@/lib/gemini.ts";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/request.ts";
import { MAX_TEXT, MIN_TEXT, STYLES, type Summary, type SummaryStyle } from "@/lib/types.ts";

export const runtime = "nodejs";
export const maxDuration = 280;

const minutes = (text: string) => text.split(/\s+/).filter(Boolean).length / 200; // ±200 kata/menit

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const style = body?.style as SummaryStyle;
    if (!STYLES.includes(style)) throw new AppError("BAD_REQUEST", "Pilih gaya ringkasan yang tersedia.");
    enforceRateLimit(req);

    let article: { title: string; date: string; text: string };
    let sourceUrl: string | null = null;
    if (body.mode === "url") {
      const loaded = await loadArticle(String(body.url ?? ""));
      article = loaded;
      sourceUrl = loaded.sourceUrl;
    } else if (body.mode === "text") {
      const text = String(body.text ?? "").trim();
      if (text.length < MIN_TEXT) throw new AppError("TEXT_TOO_SHORT", `Teks minimal ${MIN_TEXT} karakter.`);
      if (text.length > MAX_TEXT) throw new AppError("TOO_LARGE", `Teks maksimal ${MAX_TEXT.toLocaleString("id-ID")} karakter.`, 413);
      article = { title: String(body.title ?? "").trim().slice(0, 300), date: "", text };
    } else {
      throw new AppError("BAD_REQUEST", "Mode masukan tidak dikenal.");
    }

    const truncated = article.text.length > MAX_TEXT;
    article.text = article.text.slice(0, MAX_TEXT);
    const ai = await summarize(article, style);

    const originalMinutes = minutes(article.text);
    const summaryMinutes = minutes(ai.sections.map((s) => `${s.heading} ${s.text} ${s.points.join(" ")}`).join(" "));
    const result: Summary = {
      title: article.title || ai.title || "Ringkasan artikel",
      releaseDate: article.date && article.date !== "Tidak tercantum" ? article.date : ai.releaseDate || "Tidak tercantum",
      style,
      sections: ai.sections,
      sourceUrl,
      originalMinutes: Math.max(1, Math.round(originalMinutes)),
      summaryMinutes: Math.max(1, Math.round(summaryMinutes)),
      savedMinutes: Math.max(0, Math.round(originalMinutes - summaryMinutes)),
      truncated,
      createdAt: new Date().toISOString(),
      articleText: article.text,
    };
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
