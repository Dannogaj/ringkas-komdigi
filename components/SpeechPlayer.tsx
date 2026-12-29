"use client";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import type { useSpeech } from "./useSpeech";

export default function SpeechPlayer({ speech }: { speech: ReturnType<typeof useSpeech> }) {
  const { status } = speech;
  const label = status === "playing" ? "Jeda" : status === "paused" ? "Lanjutkan" : "Dengarkan";
  return (
    <section aria-label="Dengarkan ringkasan" className="border-b border-line p-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <Volume2 aria-hidden className="size-5 text-accent-text" />
        <button type="button" onClick={status === "playing" ? speech.pause : speech.play} className="btn-ghost">
          {status === "playing" ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}{label}
        </button>
        {status !== "idle" && <button type="button" onClick={speech.stop} className="btn-ghost"><Square aria-hidden className="size-4" />Berhenti</button>}
      </div>
    </section>
  );
}
