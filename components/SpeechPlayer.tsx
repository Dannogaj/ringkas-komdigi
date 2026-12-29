"use client";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import type { useSpeech } from "./useSpeech";

const RATES = [0.75, 1, 1.25, 1.5, 2];

export default function SpeechPlayer({ speech }: { speech: ReturnType<typeof useSpeech> }) {
  const { status } = speech;
  if (speech.support === "checking" || speech.support === "none") return null;
  const label = status === "playing" ? "Jeda" : status === "paused" ? "Lanjutkan" : "Dengarkan";
  return (
    <section aria-label="Dengarkan ringkasan" className="border-b border-line p-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <Volume2 aria-hidden className="size-5 text-accent-text" />
        <button type="button" onClick={status === "playing" ? speech.pause : speech.play} className="btn-ghost">
          {status === "playing" ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}{label}
        </button>
        {status !== "idle" && <button type="button" onClick={speech.stop} className="btn-ghost"><Square aria-hidden className="size-4" />Berhenti</button>}
        <label className="ml-auto flex items-center gap-2 text-sm text-muted">Kecepatan
          <select value={speech.rate} onChange={(e) => speech.changeRate(Number(e.target.value))} className="min-h-11 rounded-xl border border-line bg-surface px-2 font-semibold text-ink">
            {RATES.map((x) => <option key={x} value={x}>{x.toLocaleString("id-ID")}×</option>)}
          </select>
        </label>
      </div>
      {status !== "idle" && (
        <div role="progressbar" aria-label="Kemajuan pembacaan" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(speech.progress * 100)}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full origin-left rounded-full bg-accent-text transition-transform" style={{ transform: `scaleX(${speech.progress})` }} />
        </div>
      )}
      {speech.support === "no-voice" && (
        <p className="mt-2 text-sm text-muted">Suara bahasa Indonesia belum terpasang di perangkat ini, jadi pelafalannya bisa terdengar asing.</p>
      )}
    </section>
  );
}
