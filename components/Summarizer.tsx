"use client";
import { AlertTriangle, ClipboardPaste, FileText, FileUp, Link2, ListChecks, Loader2, Newspaper, Scale, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { checkUrl } from "@/lib/domain.ts";
import { MAX_TEXT, MIN_TEXT, STYLE_LABEL, type Summary, type SummaryStyle } from "@/lib/types.ts";
import { checkFile } from "@/lib/upload.ts";
import AskPanel from "./AskPanel";
import FilePicker from "./FilePicker";
import HistoryList from "./HistoryList";
import ResultCard from "./ResultCard";
import Skeleton from "./Skeleton";
import { useHistory } from "./useHistory";

type Mode = "url" | "text" | "file";
type Failure = { code: string; message: string };

const TABS = [
  { id: "url" as const, label: "Tautan URL", icon: Link2 },
  { id: "text" as const, label: "Tempel Teks Manual", icon: FileText },
  { id: "file" as const, label: "Unggah File", icon: FileUp },
];
const OPTIONS: { id: SummaryStyle; icon: typeof Newspaper; hint: string }[] = [
  { id: "5w1h", icon: Newspaper, hint: "Apa, siapa, kapan, di mana, mengapa, bagaimana" },
  { id: "poin", icon: ListChecks, hint: "Butir-butir penting yang cepat dipindai" },
  { id: "dampak", icon: Scale, hint: "Pihak terdampak, manfaat, risiko, dan tindak lanjut" },
];
// Galat jenis ini bisa diatasi dengan menempel teks secara manual.
const MANUAL_HELPS = ["UPSTREAM_BLOCKED", "FETCH_FAILED", "TIMEOUT", "NO_CONTENT", "NOT_HTML", "TOO_MANY_REDIRECTS", "BLOCKED_ADDRESS"];

/** Mengirim JSON atau file ke API; galat server dilempar sebagai Failure. */
async function send(url: string, init: RequestInit): Promise<any> {
  const res = await fetch(url, { method: "POST", ...init });
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data;
  throw data?.error ?? { code: "SERVER", message: `Server tidak memberikan respons yang valid (HTTP ${res.status}).` };
}

export default function Summarizer() {
  const [mode, setMode] = useState<Mode>("url");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [style, setStyle] = useState<SummaryStyle>("5w1h");
  const [fieldError, setFieldError] = useState("");
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [result, setResult] = useState<Summary | null>(null);
  const history = useHistory();
  const outputRef = useRef<HTMLDivElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  // Pada layar bertumpuk, bawa pengguna ke area hasil.
  function revealOutput() {
    if (window.matchMedia("(max-width: 1023px)").matches)
      requestAnimationFrame(() => outputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function switchMode(next: Mode) { setMode(next); setFieldError(""); }

  async function paste() {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) return setFieldError("Clipboard kosong.");
      mode === "url" ? setUrl(clip.trim()) : setText(clip);
      setFieldError("");
    } catch {
      setFieldError("Browser tidak mengizinkan akses clipboard. Tempel manual dengan Ctrl+V atau tekan lama pada kolom.");
    }
    (mode === "url" ? urlRef : textRef).current?.focus();
  }

  function clear() {
    if (mode === "url") setUrl(""); else { setText(""); setTitle(""); }
    setFieldError("");
    (mode === "url" ? urlRef : textRef).current?.focus();
  }

  function focusField() {
    if (mode === "file") document.getElementById("berkas")?.focus();
    else (mode === "url" ? urlRef : textRef).current?.focus();
  }

  function pickFile(next: File | null) {
    const check = next && checkFile(next.name, next.size);
    setFieldError(check && !check.ok ? check.reason : "");
    setFile(next);
  }

  function validate(): string {
    if (mode === "file") {
      if (!file) return "Pilih file PDF atau Word terlebih dahulu.";
      const f = checkFile(file.name, file.size);
      return f.ok ? "" : f.reason;
    }
    if (mode === "url") { const c = checkUrl(url); return c.ok ? "" : c.reason; }
    const n = text.trim().length;
    if (n < MIN_TEXT) return `Teks minimal ${MIN_TEXT} karakter (saat ini ${n}).`;
    if (n > MAX_TEXT) return `Teks maksimal ${MAX_TEXT.toLocaleString("id-ID")} karakter.`;
    return "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = validate();
    setFieldError(problem);
    if (problem) return focusField();
    controller.current?.abort();
    const current = (controller.current = new AbortController());
    setLoading(true); setFailure(null); setResult(null); revealOutput();
    try {
      const json = (body: object) => send("/api/summarize", { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: current.signal });
      let data: Summary;
      if (mode === "file" && file) {
        const doc = await send("/api/extract", { headers: { "Content-Type": "application/octet-stream", "X-File-Name": encodeURIComponent(file.name) }, body: file, signal: current.signal });
        data = { ...(await json({ mode: "text", title: doc.title, text: doc.text, style })), sourceName: file.name, truncated: doc.truncated };
      } else {
        data = await json(mode === "url" ? { mode, url, style } : { mode, title, text, style });
      }
      setResult(data); history.add(data);
    } catch (e) {
      if (current.signal.aborted) return;
      const known = typeof (e as Failure)?.code === "string" && !(e instanceof Error);
      setFailure(known ? (e as Failure) : { code: "NETWORK", message: "Tidak dapat terhubung ke server. Periksa koneksi internet Anda." });
    } finally {
      if (controller.current === current) setLoading(false);
    }
  }

  function cancel() { controller.current?.abort(); setLoading(false); }

  function open(item: Summary) {
    if (loading) cancel();
    setResult(item); setFailure(null); revealOutput();
  }

  function onTabKey(e: React.KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const at = TABS.findIndex((t) => t.id === mode) + (e.key === "ArrowRight" ? 1 : TABS.length - 1);
    const next = TABS[at % TABS.length].id;
    switchMode(next);
    document.getElementById("tab-" + next)?.focus();
  }

  const value = mode === "url" ? url : title + text;
  const errorProps = { "aria-invalid": !!fieldError, "aria-describedby": "bantuan" + (fieldError ? " galat-kolom" : "") };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
      <div className="min-w-0 space-y-6">
        <form onSubmit={submit} noValidate className="card p-4 sm:p-6">
          <div role="tablist" aria-label="Sumber artikel" className="grid grid-cols-3 gap-1 rounded-xl bg-subtle p-1">
            {TABS.map((t) => (
              <button key={t.id} id={"tab-" + t.id} type="button" role="tab" aria-selected={mode === t.id} aria-controls="panel-masukan"
                tabIndex={mode === t.id ? 0 : -1} onClick={() => switchMode(t.id)} onKeyDown={onTabKey}
                className={`btn flex-col gap-1 px-1 py-2 text-center text-xs leading-tight sm:text-sm ${mode === t.id ? "bg-surface text-accent-text shadow-sm" : "text-muted hover:text-ink"}`}>
                <t.icon aria-hidden className="size-4 shrink-0" />{t.label}
              </button>
            ))}
          </div>

          <div id="panel-masukan" role="tabpanel" aria-labelledby={"tab-" + mode} className="mt-5">
            {mode === "url" ? (
              <>
                <label htmlFor="url" className="mb-1.5 block text-sm font-semibold">URL artikel atau siaran pers</label>
                <input ref={urlRef} id="url" type="url" inputMode="url" autoComplete="off" spellCheck={false} value={url}
                  onChange={(e) => { setUrl(e.target.value); setFieldError(""); }}
                  onBlur={() => url.trim() && setFieldError(validate())}
                  placeholder="https://contoh.com/judul-artikel" className="field" {...errorProps} />
                <p id="bantuan" className="mt-1.5 text-sm text-muted">Tautan artikel dari situs publik mana pun.</p>
              </>
            ) : mode === "file" ? (
              <>
                <FilePicker file={file} onChange={pickFile} invalid={!!fieldError} describedBy={errorProps["aria-describedby"]} />
                <p id="bantuan" className="mt-1.5 text-sm text-muted">File hanya dibaca untuk diringkas dan tidak disimpan di server.</p>
              </>
            ) : (
              <>
                <label htmlFor="judul" className="mb-1.5 block text-sm font-semibold">Judul <span className="font-normal text-muted">(opsional)</span></label>
                <input id="judul" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} className="field" />
                <label htmlFor="teks" className="mb-1.5 mt-4 block text-sm font-semibold">Isi artikel</label>
                <textarea ref={textRef} id="teks" rows={9} value={text} onChange={(e) => { setText(e.target.value); setFieldError(""); }}
                  placeholder="Salin seluruh isi artikel ke sini…" className="field resize-y" {...errorProps} />
                <p id="bantuan" className="mt-1.5 text-sm text-muted">{text.length.toLocaleString("id-ID")} / {MAX_TEXT.toLocaleString("id-ID")} karakter (minimal {MIN_TEXT}).</p>
              </>
            )}
            {fieldError && <p id="galat-kolom" role="alert" className="mt-1.5 flex gap-1.5 text-sm font-medium text-danger"><AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />{fieldError}</p>}
            {mode !== "file" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={paste} className="btn-ghost"><ClipboardPaste aria-hidden className="size-4" />Tempel</button>
                <button type="button" onClick={clear} disabled={!value} className="btn-ghost"><X aria-hidden className="size-4" />Hapus</button>
              </div>
            )}
          </div>

          <fieldset className="mt-6">
            <legend className="mb-2 text-sm font-semibold">Gaya ringkasan</legend>
            <div className="space-y-2">
              {OPTIONS.map((o) => (
                <label key={o.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 transition-colors hover:bg-subtle has-checked:border-accent-text has-checked:bg-soft">
                  <input type="radio" name="gaya" value={o.id} checked={style === o.id} onChange={() => setStyle(o.id)} className="mt-1 size-4 shrink-0 accent-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{STYLE_LABEL[o.id]}</span>
                    <span className="block text-sm text-muted">{o.hint}</span>
                  </span>
                  <o.icon aria-hidden className="size-5 shrink-0 text-accent-text" />
                </label>
              ))}
            </div>
          </fieldset>

          <button type="submit" disabled={loading} className="btn-primary mt-6 min-h-12 w-full text-base">
            {loading ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Sparkles aria-hidden className="size-5" />}
            {loading ? "Memproses…" : "Ringkas Sekarang"}
          </button>
        </form>

        <section aria-labelledby="judul-riwayat" className="card hidden p-4 sm:p-6 lg:block">
          <HistoryList id="judul-riwayat" history={history} open={open} />
        </section>
      </div>

      <div className="min-w-0 space-y-6">
        <div ref={outputRef} className="scroll-mt-4" aria-busy={loading}>
          <p role="status" className="sr-only">{loading ? "Sedang membuat ringkasan" : result ? "Ringkasan siap" : ""}</p>
          {loading ? <Skeleton cancel={cancel} />
            : failure ? (
              <div role="alert" className="card border-danger/40 bg-danger-bg p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-bold text-danger"><AlertTriangle aria-hidden className="size-5" />Ringkasan gagal dibuat</h2>
                <p className="mt-2">{failure.message}</p>
                {mode === "url" && MANUAL_HELPS.includes(failure.code) && (
                  <button type="button" onClick={() => { switchMode("text"); setFailure(null); setTimeout(() => textRef.current?.focus()); }} className="btn-primary mt-4">
                    <FileText aria-hidden className="size-4" />Beralih ke Teks Manual
                  </button>
                )}
              </div>
            ) : result ? (
              <div className="space-y-6">
                <ResultCard summary={result} />
                {/* Riwayat dari versi lama belum menyimpan teks artikelnya. */}
                {result.articleText && <AskPanel key={result.createdAt} summary={result} />}
              </div>
            )
            : (
              <div className="card grid min-h-64 place-items-center border-dashed p-8 text-center lg:min-h-[32rem]">
                <div>
                  <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-soft text-accent-text"><Newspaper aria-hidden className="size-8" /></span>
                  <h2 className="mt-4 text-lg font-bold">Hasil ringkasan akan tampil di sini</h2>
                  <p className="mx-auto mt-1 max-w-sm text-muted">Masukkan tautan, teks, atau file artikel, pilih gaya ringkasan, lalu tekan Ringkas Sekarang.</p>
                </div>
              </div>
            )}
        </div>
        <section aria-labelledby="judul-riwayat-seluler" className="card p-4 sm:p-6 lg:hidden">
          <HistoryList id="judul-riwayat-seluler" history={history} open={open} />
        </section>
      </div>
    </div>
  );
}
