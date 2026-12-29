"use client";
import { FileText, FileUp, X } from "lucide-react";
import { useRef, useState } from "react";
import { ACCEPT } from "@/lib/upload.ts";

type Props = { file: File | null; onChange: (file: File | null) => void; invalid: boolean; describedBy: string };

const size = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;

export default function FilePicker({ file, onChange, invalid, describedBy }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  function remove() {
    if (input.current) input.current.value = ""; // agar file yang sama bisa dipilih lagi
    onChange(null);
    input.current?.focus();
  }

  return (
    <>
      <label htmlFor="berkas" className="mb-1.5 block text-sm font-semibold">File PDF atau Word</label>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onChange(f); }}
        className={`relative grid min-h-36 place-items-center rounded-xl border-2 border-dashed p-4 text-center transition-colors focus-within:border-accent-text hover:bg-subtle ${over ? "border-accent-text bg-soft" : invalid ? "border-danger" : "border-line"}`}>
        <input ref={input} id="berkas" type="file" accept={ACCEPT} aria-invalid={invalid} aria-describedby={describedBy}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onChange(f); }}
          className="absolute inset-0 size-full cursor-pointer opacity-0" />
        <div className="min-w-0 max-w-full">
          {file ? <FileText aria-hidden className="mx-auto size-7 text-accent-text" /> : <FileUp aria-hidden className="mx-auto size-7 text-accent-text" />}
          <p className="mt-2 break-words text-sm font-semibold">{file ? file.name : "Seret file ke sini, atau klik untuk memilih"}</p>
          <p className="text-sm text-muted">{file ? `${size(file.size)} · klik untuk mengganti` : "PDF atau Word (.docx), maksimal 4 MB"}</p>
        </div>
      </div>
      {file && (
        <button type="button" onClick={remove} className="btn-ghost mt-3 w-full"><X aria-hidden className="size-4" />Hapus file</button>
      )}
    </>
  );
}
