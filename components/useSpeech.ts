"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pickVoice, toChunks } from "@/lib/speech.ts";
import type { Summary } from "@/lib/types.ts";

const RATE_KEY = "ringkas-komdigi:rate";

export type SpeechStatus = "idle" | "playing" | "paused";

export function useSpeech(summary: Summary) {
  const chunks = useMemo(() => toChunks(summary), [summary]);
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [index, setIndex] = useState(0);
  const [rate, setRate] = useState(1);
  const rateRef = useRef(1);
  const [support, setSupport] = useState<"checking" | "none" | "no-voice" | "ok">("checking");
  // Setiap ucapan baru menaikkan nomor sesi, sehingga event dari ucapan lama diabaikan.
  const session = useRef(0);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(RATE_KEY));
      if (saved >= 0.5 && saved <= 2) { rateRef.current = saved; setRate(saved); }
    } catch {}
  }, []);

  // Daftar suara dimuat menyusul, jadi diperiksa ulang saat browser mengabarkannya.
  useEffect(() => {
    if (!("speechSynthesis" in window)) return setSupport("none");
    const check = () => setSupport(pickVoice(window.speechSynthesis.getVoices()) ? "ok" : "no-voice");
    check();
    window.speechSynthesis.addEventListener?.("voiceschanged", check);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", check);
  }, []);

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
      u.rate = rateRef.current;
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

  /** Kecepatan baru langsung terdengar: kalimat yang sedang dibaca diulang. */
  function changeRate(value: number) {
    rateRef.current = value;
    setRate(value);
    try { localStorage.setItem(RATE_KEY, String(value)); } catch {}
    if (status === "playing") speakFrom(index);
  }

  // Berhenti saat ringkasan diganti atau halaman ditutup.
  useEffect(() => () => { halt(); setStatus("idle"); setIndex(0); }, [summary, halt]);

  const active = status !== "idle";
  return {
    /** Bagian yang sedang dibacakan (-1 untuk judul), null bila tidak aktif. */
    section: active ? chunks[index]?.section ?? null : null,
    progress: active && chunks.length ? (index + 1) / chunks.length : 0,
    support, status, play: () => speakFrom(status === "paused" ? index : 0), pause, stop, rate, changeRate,
  };
}
