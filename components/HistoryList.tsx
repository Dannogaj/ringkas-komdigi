"use client";
import { History, Trash2 } from "lucide-react";
import { STYLE_LABEL, type Summary } from "@/lib/types.ts";
import type { useHistory } from "./useHistory";

export default function HistoryList({ id, history, open }: { id: string; history: ReturnType<typeof useHistory>; open: (s: Summary) => void }) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="flex items-center gap-2 font-bold"><History aria-hidden className="size-5 text-accent-text" />Riwayat (5 terakhir)</h2>
        {history.items.length > 0 && <button type="button" onClick={() => confirm("Hapus semua riwayat?") && history.clear()} className="btn text-muted hover:text-danger">Hapus semua</button>}
      </div>
      {history.items.length === 0 ? <p className="mt-2 text-sm text-muted">Belum ada riwayat. Ringkasan hanya disimpan di browser ini.</p> : (
        <ul className="mt-2 divide-y divide-line">
          {history.items.map((item) => (
            <li key={item.createdAt} className="flex items-center gap-2 py-1">
              <button type="button" onClick={() => open(item)} className="min-h-11 min-w-0 flex-1 rounded-lg px-2 py-2 text-left hover:bg-subtle">
                <span className="line-clamp-2 text-sm font-semibold">{item.title}</span>
                <span className="block text-xs text-muted">{STYLE_LABEL[item.style]} · {new Date(item.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</span>
              </button>
              <button type="button" onClick={() => history.remove(item.createdAt)} aria-label={`Hapus dari riwayat: ${item.title}`} className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-danger">
                <Trash2 aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
