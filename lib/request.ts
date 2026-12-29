import { AppError } from "./errors.ts";
import { allow } from "./rate-limit.ts";

/** Membaca body per potongan dan berhenti begitu melewati batas, tanpa mempercayai Content-Length. */
export async function readBytes(req: Request, max: number, tooLarge: string): Promise<Buffer> {
  const reader = req.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new AppError("TOO_LARGE", tooLarge, 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function readJson(req: Request, max = 200_000): Promise<any> {
  if (!req.headers.get("content-type")?.includes("application/json"))
    throw new AppError("BAD_REQUEST", "Content-Type harus application/json.", 415);
  const bytes = await readBytes(req, max, "Data yang dikirim terlalu besar.");
  try { return JSON.parse(bytes.toString("utf8")); }
  catch { throw new AppError("BAD_REQUEST", "Format permintaan tidak valid."); }
}

export function enforceRateLimit(req: Request) {
  const ip = process.env.TRUST_PROXY === "true"
    ? req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown"
    : "shared";
  const perClient = Number(process.env.RATE_LIMIT_PER_MINUTE) || 8;
  const global = Number(process.env.RATE_LIMIT_GLOBAL_PER_MINUTE) || 60;
  if ((ip !== "shared" && !allow("ip:" + ip, perClient)) || !allow("global", global))
    throw new AppError("RATE_LIMITED", "Terlalu banyak permintaan. Tunggu sekitar satu menit.", 429);
}

export function errorResponse(e: unknown): Response {
  if (e instanceof AppError) return Response.json({ error: { code: e.code, message: e.message } }, { status: e.status });
  console.error(e);
  return Response.json({ error: { code: "INTERNAL", message: "Terjadi kesalahan pada server. Silakan coba lagi." } }, { status: 500 });
}
