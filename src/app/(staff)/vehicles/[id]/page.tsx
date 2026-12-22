import { AlertTriangle, Plus, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlateEditor } from "@/components/plate-editor";
import { StatusTag } from "@/components/ui";
import { dict } from "@/i18n";
import { FAULTS, label, POWERTRAINS, WORKS } from "@/lib/catalog";
import { showDate, showNumber, showPhone, showPlate } from "@/lib/format";
import { staffLang } from "@/lib/http";
import { getVehicle } from "@/lib/vehicles";

export default async function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  let d;
  try { d = getVehicle((await params).id); } catch { notFound(); }
  const lang = await staffLang();
  const t = dict(lang);
  const { vehicle: v, owner, visits, warranties } = d;
  const sep = lang === "zh" ? "、" : ", ";
  const facts = [
    [t.vehicle.currentOwner, owner.name], [t.owner.phone, showPhone(owner.phone)], [t.vehicle.powertrain, label(POWERTRAINS, v.powertrain, lang)],
    [t.vehicle.refrigerant, v.refrigerant], [t.vehicle.vin, v.vin],
  ].filter(([, x]) => x);
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><PlateEditor id={v.id} plate={v.plate} /><h1 className="mt-3">{v.make} {v.model} {v.year}</h1></div>
        <Link href={`/new?plate=${encodeURIComponent(showPlate(v.plate))}`} className="btn btn-primary"><Plus size={20} aria-hidden />{t.nav.newJob}</Link>
      </div>
      <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">{facts.map(([k, x]) => <div key={k}><dt className="hint">{k}</dt><dd className="num font-semibold">{x}</dd></div>)}</dl>
      {warranties.length > 0 && (
        <aside className="mt-6 flex gap-3 rounded-2xl bg-ok-tint p-4"><ShieldCheck className="mt-0.5 shrink-0 text-ok" size={22} aria-hidden />
          <div><p className="font-semibold text-ok">{t.vehicle.underWarranty}</p><ul>{warranties.map((w) => <li key={w.id}>{w.name}: {t.vehicle.warrantyUntil(showDate(w.until, lang))}</li>)}</ul></div></aside>
      )}
      <h2 className="mt-9">{t.vehicle.history}</h2>
      {visits.length === 0 ? <p className="hint mt-3">{t.vehicle.noHistory}</p> : (
        <ol className="mt-3 divide-y divide-line border-y border-line">
          {visits.map((j) => (
            <li key={j.id} className="grid gap-x-6 gap-y-2 py-5 sm:grid-cols-[9rem_1fr]">
              <div className="num"><p className="font-bold">{showDate(j.at, lang)}</p>{j.mileage !== null && <p className="hint">{showNumber(j.mileage)} km</p>}</div>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2"><Link className="num font-semibold text-brand underline underline-offset-4" href={j.status === "done" ? `/jobs/${j.id}/report` : `/jobs/${j.id}`}>{j.number}</Link><StatusTag status={j.status} t={t} />
                  {j.otherOwner && <span className="hint">{t.vehicle.pastOwner}: {j.otherOwner}</span>}</p>
                {j.conclusion && <p className="mt-2 font-medium">{j.conclusion}</p>}
                {j.faults.length > 0 && <p className="mt-1">{j.faults.map((f) => label(FAULTS, f, lang)).join(sep)}</p>}
                {(j.works.length > 0 || j.parts.length > 0) && <p className="hint mt-1">{[...j.works.map((w) => label(WORKS, w, lang)), ...j.parts].filter(Boolean).join(sep)}</p>}
                {j.recurring.length > 0 && <p className="tag tag-attention mt-2 whitespace-normal"><AlertTriangle size={16} className="shrink-0" aria-hidden />{t.vehicle.recurring}: {j.recurring.map((f) => label(FAULTS, f, lang)).join(sep)}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
