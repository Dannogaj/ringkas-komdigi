import { Info, Newspaper } from "lucide-react";
import Summarizer from "@/components/Summarizer";
import ThemeToggle from "@/components/ThemeToggle";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#konten" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">Lewati ke konten</a>
      <header className="bg-primary text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/20"><Newspaper aria-hidden className="size-6" /></span>
            <div>
              <p className="text-lg font-bold leading-tight">Ringkas Artikel</p>
              <p className="text-xs text-blue-100">Peringkas berita dan artikel</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
        <div className="border-t border-white/10 bg-accent">
          <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
            <h1 className="max-w-3xl text-balance text-2xl font-extrabold leading-tight sm:text-4xl">Pahami artikel apa pun lebih cepat</h1>
            <p className="mt-2 max-w-2xl text-sm text-blue-50 sm:text-base">Tempel tautan atau teks artikel, pilih gaya ringkasan, lalu salin atau bagikan hasilnya.</p>
          </div>
        </div>
      </header>

      <main id="konten" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Summarizer />
      </main>

      <footer className="border-t border-line bg-surface">
        <p className="mx-auto flex max-w-7xl gap-2 px-4 py-5 text-sm text-muted sm:px-6 lg:px-8">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>Ringkasan dibuat oleh AI dan dapat keliru; selalu rujuk artikel asli. Jangan menempelkan data pribadi atau dokumen rahasia — teks diproses oleh Google Gemini.</span>
        </p>
      </footer>
    </div>
  );
}
