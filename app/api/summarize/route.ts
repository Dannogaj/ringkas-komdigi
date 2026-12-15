import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors.ts";
import { loadArticle } from "@/lib/article.ts";
import { summarize } from "@/lib/gemini.ts";
import { allow } from "@/lib/rate-limit.ts";
import { MAX_TEXT, MIN_TEXT, STYLES, type Summary, type SummaryStyle } from "@/lib/types.ts";

export const runtime = "nodejs";
export const maxDuration = 280;

const MAX_REQUEST_BYTES = 200_000;
const minutes = (text: string) => text.split(/\s+/).filter(Boolean).length / 200; // ±200 kata/menit

async function readJson(req: Request): Promise<any> {
  if (!req.headers.get("content-type")?.includes("application/json"))
    throw new AppError("BAD_REQUEST", "Content-Type harus application/json.", 415);
  const reader = req.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_REQUEST_BYTES) {
      await reader.cancel();
      throw new AppError("TOO_LARGE", "Data yang dikirim terlalu besar.", 413);
    }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new AppError("BAD_REQUEST", "Format permintaan tidak valid."); }
}

function enforceRateLimit(req: Request) {
  const ip = process.env.TRUST_PROXY === "true"
    ? req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown"
    : "shared";
  const perClient = Number(process.env.RATE_LIMIT_PER_MINUTE) || 8;
  const global = Number(process.env.RATE_LIMIT_GLOBAL_PER_MINUTE) || 60;
  if ((ip !== "shared" && !allow("ip:" + ip, perClient)) || !allow("global", global))
    throw new AppError("RATE_LIMITED", "Terlalu banyak permintaan. Tunggu sekitar satu menit.", 429);
}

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
    };
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ error: { code: e.code, message: e.message } }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: { code: "INTERNAL", message: "Terjadi kesalahan pada server. Silakan coba lagi." } }, { status: 500 });
  }
}
