"use client";
import { useEffect, useState } from "react";
import type { Summary } from "@/lib/types.ts";

const KEY = "ringkas-komdigi:history";
const LIMIT = 5;

const valid = (x: any): x is Summary =>
  typeof x?.title === "string" && typeof x?.createdAt === "string" && Array.isArray(x?.sections) &&
  x.sections.every((s: any) => typeof s?.heading === "string" && Array.isArray(s?.points));

export function useHistory() {
  const [items, setItems] = useState<Summary[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(saved)) setItems(saved.filter(valid).slice(0, LIMIT));
    } catch {}
  }, []);

  function update(fn: (prev: Summary[]) => Summary[]) {
    setItems((prev) => {
      const next = fn(prev).slice(0, LIMIT);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }

  return {
    items,
    add: (s: Summary) => update((prev) => [s, ...prev]),
    remove: (id: string) => update((prev) => prev.filter((x) => x.createdAt !== id)),
    clear: () => update(() => []),
  };
}
