"use client";
import { ChevronLeft, ChevronRight, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SnapPhoto } from "@/lib/report-types";
import { useT } from "./lang";

export type ViewPhoto = SnapPhoto & { caption: string };

export function Lightbox({ items, index, base, onClose, onDelete }: {
  items: ViewPhoto[]; index: number; base: string; onClose: () => void; onDelete?: (id: string) => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(index);
  const p = items[i];
  const move = (d: number) => setI((n) => (n + d + items.length) % items.length);
  useEffect(() => { ref.current?.showModal(); }, []);
  if (!p) return null;
  const btn = "inline-flex size-12 items-center justify-center rounded-xl bg-black/60 text-white hover:bg-black/85";
  return (
    <dialog ref={ref} onClose={onClose} aria-label={p.caption} className="no-print m-0 size-full max-h-none max-w-none bg-[#05080b] text-white"
      onKeyDown={(e) => { if (e.key === "ArrowLeft") move(-1); if (e.key === "ArrowRight") move(1); }}
      onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}>
      <div className="flex size-full flex-col">
        <div className="flex items-center gap-3 p-3">
          <p className="mr-auto pl-1 font-semibold">{p.caption}{items.length > 1 && <span className="num ml-3 font-normal text-white/75">{i + 1} / {items.length}</span>}</p>
          {onDelete && <button type="button" className={btn} aria-label={t.common.remove} onClick={() => onDelete(p.id)}><Trash2 size={22} aria-hidden /></button>}
          <button type="button" autoFocus className={btn} aria-label={t.common.close} onClick={() => ref.current?.close()}><X size={24} aria-hidden /></button>
        </div>
        <div className="relative min-h-0 flex-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={p.id} src={`${base}/${p.id}`} alt={p.caption} width={p.w} height={p.h} className="size-full object-contain" />
          {items.length > 1 && <>
            <button type="button" className={`${btn} absolute left-3 top-1/2 -translate-y-1/2`} aria-label={t.photo.prev} onClick={() => move(-1)}><ChevronLeft size={26} aria-hidden /></button>
            <button type="button" className={`${btn} absolute right-3 top-1/2 -translate-y-1/2`} aria-label={t.photo.next} onClick={() => move(1)}><ChevronRight size={26} aria-hidden /></button>
          </>}
        </div>
      </div>
    </dialog>
  );
}
