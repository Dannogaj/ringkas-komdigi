"use client";
import { CalendarDays, Check, Clock, Copy, Download, ExternalLink, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { fileName, toPlainText, whatsappUrl } from "@/lib/format.ts";
import { STYLE_LABEL, type Summary } from "@/lib/types.ts";
import SpeechPlayer from "./SpeechPlayer";
import { useSpeech } from "./useSpeech";

export default function ResultCard({ summary }: { summary: Summary }) {
  const [copy, setCopy] = useState<"idle" | "ok" | "fail">("idle");
  const speech = useSpeech(summary);

  useEffect(() => {
    if (copy === "idle") return;
    const t = setTimeout(() => setCopy("idle"), 2500);
    return () => clearTimeout(t);
  }, [copy]);

  async function copyText() {
    try { await navigator.clipboard.writeText(toPlainText(summary)); setCopy("ok"); }
    catch { setCopy("fail"); }
  }

  function download() {
    const url = URL.createObjectURL(new Blob(["﻿" + toPlainText(summary)], { type: "text/plain;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: fileName(summary) });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <article className="card overflow-hidden" aria-labelledby="judul-hasil">
      <div className="border-b border-line bg-soft p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-wider text-accent-text">{STYLE_LABEL[summary.style]}</p>
        <h2 id="judul-hasil" className="mt-2 text-balance break-words text-xl font-bold leading-snug sm:text-2xl">{summary.title}</h2>
        <dl className="mt-4 flex flex-wrap gap-2 text-sm">
          <div className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2">
            <CalendarDays aria-hidden className="size-4 text-accent-text" /><dt className="text-muted">Rilis</dt><dd className="font-semibold">{summary.releaseDate}</dd>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2">
            <Clock aria-hidden className="size-4 text-accent-text" /><dt className="text-muted">Hemat baca</dt>
            <dd className="font-semibold">{summary.savedMinutes > 0 ? `±${summary.savedMinutes} menit` : "< 1 menit"}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-muted">Artikel asli ±{summary.originalMinutes} menit, ringkasan ±{summary.summaryMinutes} menit (asumsi 200 kata per menit).</p>
      </div>

      <SpeechPlayer speech={speech} />

      <div className="space-y-5 p-5 sm:p-6">
        {summary.truncated && <p className="rounded-xl bg-subtle p-3 text-sm">Artikel sangat panjang; hanya bagian awalnya yang diringkas.</p>}
        {summary.sections.map((s, i) => (
          <section key={i} className={`border-l-4 border-accent py-1 pl-4 transition-colors ${speech.section === i ? "rounded-r-lg bg-soft" : ""}`}>
            {s.heading && <h3 className="font-bold">{s.heading}</h3>}
            {s.text && <p className="mt-1 max-w-prose whitespace-pre-line break-words">{s.text}</p>}
            {s.points.length > 0 && (
              <ul className="mt-2 max-w-prose list-disc space-y-1.5 pl-5 marker:text-accent-text">
                {s.points.map((p, j) => <li key={j} className="break-words">{p}</li>)}
              </ul>
            )}
          </section>
        ))}
        {summary.sourceUrl && (
          <a href={summary.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent-text underline underline-offset-4">
            Baca artikel asli <ExternalLink aria-hidden className="size-4" />
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 border-t border-line p-4 sm:grid-cols-3 sm:px-6">
        <button type="button" onClick={copyText} className="btn-primary">
          {copy === "ok" ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
          {copy === "ok" ? "Tersalin" : "Salin Teks"}
        </button>
        <button type="button" onClick={download} className="btn-ghost"><Download aria-hidden className="size-4" />Unduh (.TXT)</button>
        <a href={whatsappUrl(summary)} target="_blank" rel="noopener noreferrer" className="btn-ghost"><MessageCircle aria-hidden className="size-4" />Bagikan ke WhatsApp</a>
        <p role="status" className="text-sm text-danger sm:col-span-3 empty:hidden">{copy === "fail" ? "Browser menolak akses clipboard. Gunakan tombol Unduh." : ""}</p>
      </div>
    </article>
  );
}
