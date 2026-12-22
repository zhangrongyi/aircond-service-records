"use client";
import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorCode } from "@/lib/api";
import { showPlate } from "@/lib/format";
import { useT } from "./lang";
import { Plate } from "./ui";

export function PlateEditor({ id, plate }: { id: string; plate: string }) {
  const t = useT();
  const router = useRouter();
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState("");
  if (value === null) return (
    <div className="flex items-center gap-1"><Plate value={plate} className="text-3xl" />
      <button type="button" className="icon-btn" aria-label={`${t.common.edit}: ${t.vehicle.plate}`} onClick={() => setValue(showPlate(plate))}><Pencil size={18} aria-hidden /></button></div>
  );
  return (
    <form className="flex flex-wrap gap-2" onSubmit={async (e) => {
      e.preventDefault(); setError("");
      try { await api(`/api/vehicles/${id}`, "PATCH", { plate: value }); setValue(null); router.refresh(); } catch (err) { setError(errorCode(err)); }
    }}>
      <input className="input w-44! font-bold uppercase" autoFocus aria-label={t.vehicle.plate} value={value} onChange={(e) => setValue(e.target.value)} minLength={2} maxLength={16} required />
      <button className="btn btn-navy">{t.common.save}</button><button type="button" className="btn btn-line" onClick={() => { setValue(null); setError(""); }}>{t.common.cancel}</button>
      {error && <p role="alert" className="error w-full">{t.errors[error] ?? t.errors.unknown}</p>}
    </form>
  );
}
