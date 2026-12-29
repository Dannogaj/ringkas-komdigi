"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pickVoice, toChunks } from "@/lib/speech.ts";
import type { Summary } from "@/lib/types.ts";

export type SpeechStatus = "idle" | "playing" | "paused";

export function useSpeech(summary: Summary) {
  const chunks = useMemo(() => toChunks(summary), [summary]);
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [index, setIndex] = useState(0);
  // Setiap ucapan baru menaikkan nomor sesi, sehingga event dari ucapan lama diabaikan.
  const session = useRef(0);

  const halt = useCallback(() => {
    session.current++;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  function speakFrom(start: number) {
    halt();
    const id = session.current;
    const voice = pickVoice(window.speechSynthesis.getVoices());
    const next = (i: number) => {
      if (id !== session.current) return;
      if (i >= chunks.length) { setStatus("idle"); setIndex(0); return; }
      setIndex(i);
      const u = new SpeechSynthesisUtterance(chunks[i].text);
      u.lang = "id-ID";
      if (voice) u.voice = voice;
      u.onend = () => next(i + 1);
      u.onerror = () => { if (id === session.current) setStatus("idle"); };
      window.speechSynthesis.speak(u);
    };
    setStatus("playing");
    next(start);
  }

  // Bukan speechSynthesis.pause(): di Chrome Android fungsi itu tidak bisa dilanjutkan.
  function pause() { halt(); setStatus("paused"); }

  function stop() { halt(); setStatus("idle"); setIndex(0); }

  // Berhenti saat ringkasan diganti atau halaman ditutup.
  useEffect(() => () => { halt(); setStatus("idle"); setIndex(0); }, [summary, halt]);

  return { status, play: () => speakFrom(status === "paused" ? index : 0), pause, stop };
}
