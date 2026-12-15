"use client";

export default function Skeleton({ cancel }: { cancel: () => void }) {
  const bar = "animate-pulse rounded-md bg-line";
  return (
    <div className="card overflow-hidden">
      <div aria-hidden className="space-y-3 border-b border-line bg-soft p-6">
        <div className={`${bar} h-3 w-40`} /><div className={`${bar} h-7 w-11/12`} /><div className={`${bar} h-7 w-2/3`} />
        <div className="flex gap-2 pt-2"><div className={`${bar} h-9 w-36`} /><div className={`${bar} h-9 w-36`} /></div>
      </div>
      <div aria-hidden className="space-y-6 p-6">
        {[0, 1, 2, 3].map((i) => (<div key={i} className="space-y-2"><div className={`${bar} h-4 w-28`} /><div className={`${bar} h-3 w-full`} /><div className={`${bar} h-3 w-5/6`} /></div>))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4 sm:px-6">
        <p className="text-sm text-muted">Mengambil artikel dan menyusun ringkasan…</p>
        <button type="button" onClick={cancel} className="btn-ghost">Batalkan</button>
      </div>
    </div>
  );
}
