"use client";
import { AlertTriangle, Loader2, MessageCircleQuestion, Quote, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MAX_QUESTION, MIN_QUESTION, type Answer, type Summary } from "@/lib/types.ts";

type Item = Answer & { question: string };

const SUGGESTIONS = ["Siapa saja yang disebut di artikel ini?", "Angka atau target apa yang disebutkan?", "Apa langkah selanjutnya?"];

export default function AskPanel({ summary }: { summary: Summary }) {
  const [question, setQuestion] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  async function submit(text: string) {
    const q = text.trim();
    if (q.length < MIN_QUESTION || pending) return;
    const current = (controller.current = new AbortController());
    setPending(q); setError(""); setQuestion("");
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: summary.title, text: summary.articleText, question: q }),
        signal: current.signal,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.answer) setItems((prev) => [...prev, { ...data, question: q }]);
      else { setError(data?.error?.message ?? `Server tidak memberikan respons yang valid (HTTP ${res.status}).`); setQuestion(q); }
    } catch {
      if (current.signal.aborted) return;
      setError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
      setQuestion(q); // agar tidak perlu mengetik ulang
    }
    setPending("");
  }

  return (
    <section aria-labelledby="judul-tanya" className="card p-5 sm:p-6">
      <h2 id="judul-tanya" className="flex items-center gap-2 text-lg font-bold"><MessageCircleQuestion aria-hidden className="size-5 text-accent-text" />Tanya artikel ini</h2>
      <p className="mt-1 text-sm text-muted">AI menjawab hanya dari isi artikel.</p>

      <div role="log" aria-label="Jawaban" className="space-y-4 empty:hidden [&:not(:empty)]:mt-4">
        {items.map((x, i) => (
          <div key={i} className="space-y-2">
            <p className="ml-auto w-fit max-w-[85%] break-words rounded-2xl rounded-br-sm bg-accent px-4 py-2 text-white">{x.question}</p>
            <div className="w-fit max-w-[95%] rounded-2xl rounded-bl-sm bg-subtle px-4 py-3">
              {!x.found && <p className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">Tidak ada di artikel</p>}
              <p className="whitespace-pre-line break-words">{x.answer}</p>
              {x.quote && (
                <blockquote className="mt-2 flex gap-2 border-t border-line pt-2 text-sm text-muted">
                  <Quote aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-text" /><span className="min-w-0 break-words">Kutipan artikel: “{x.quote}”</span>
                </blockquote>
              )}
            </div>
          </div>
        ))}
        {pending && (
          <div className="space-y-2">
            <p className="ml-auto w-fit max-w-[85%] break-words rounded-2xl rounded-br-sm bg-accent px-4 py-2 text-white">{pending}</p>
            <p className="flex w-fit items-center gap-2 rounded-2xl rounded-bl-sm bg-subtle px-4 py-3 text-muted"><Loader2 aria-hidden className="size-4 animate-spin" />Mencari jawaban di artikel…</p>
          </div>
        )}
      </div>

      {!items.length && !pending && (
        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => submit(s)} className="btn-ghost py-2 text-left font-medium">{s}</button>)}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); submit(question); }} className="mt-4">
        <label htmlFor="pertanyaan" className="mb-1.5 block text-sm font-semibold">Pertanyaan Anda</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="pertanyaan" value={question} maxLength={MAX_QUESTION} autoComplete="off" onChange={(e) => setQuestion(e.target.value)}
            placeholder="Contoh: Berapa target yang disebutkan?" className="field sm:flex-1" />
          <button type="submit" disabled={!!pending || question.trim().length < MIN_QUESTION} className="btn-primary min-h-12"><Send aria-hidden className="size-4" />Tanya</button>
        </div>
        {error && <p role="alert" className="mt-1.5 flex gap-1.5 text-sm font-medium text-danger"><AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />{error}</p>}
      </form>
    </section>
  );
}
