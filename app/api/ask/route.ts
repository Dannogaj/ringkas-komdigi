import { ask } from "@/lib/ask.ts";
import { AppError } from "@/lib/errors.ts";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/request.ts";
import { MAX_QUESTION, MAX_TEXT, MIN_QUESTION, MIN_TEXT } from "@/lib/types.ts";

export const runtime = "nodejs";
export const maxDuration = 280;

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const question = String(body?.question ?? "").trim();
    const text = String(body?.text ?? "").trim();
    if (question.length < MIN_QUESTION || question.length > MAX_QUESTION)
      throw new AppError("BAD_QUESTION", `Pertanyaan harus ${MIN_QUESTION} sampai ${MAX_QUESTION} karakter.`);
    if (text.length < MIN_TEXT || text.length > MAX_TEXT) throw new AppError("BAD_REQUEST", "Teks artikel tidak valid.");
    enforceRateLimit(req);
    const answer = await ask({ title: String(body.title ?? "").slice(0, 300), text }, question);
    return Response.json(answer, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
