"use client";
import { ArrowRight, MapPin, Phone } from "lucide-react";
import { createContext, useContext, useState } from "react";
import * as C from "@/lib/catalog";
import { addMonths, showDate, showDay, showNumber, showPhone } from "@/lib/format";
import type { ReadingData, SnapPhoto, Snapshot } from "@/lib/report-types";
import { useLang, useT } from "./lang";
import { Lightbox, type ViewPhoto } from "./lightbox";
import { InspectionTag, Plate } from "./ui";

const ORDER = { action: 0, attention: 1, ok: 2, unchecked: 3 };

const Viewer = createContext<{ base: string; show: (items: ViewPhoto[], index: number) => void }>({ base: "", show: () => {} });
const wrap = (list: SnapPhoto[], caption: string): ViewPhoto[] => list.map((p) => ({ ...p, caption }));

function Pic({ items, index = 0, className = "aspect-[4/3]" }: { items: ViewPhoto[]; index?: number; className?: string }) {
  const t = useT();
  const { base, show } = useContext(Viewer);
  const p = items[index];
  return (
    <button type="button" className={`block w-full overflow-hidden rounded-xl bg-wash ${className}`} onClick={() => show(items, index)} aria-label={`${t.photo.view}: ${p.caption}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${base}/${p.id}?size=thumb`} alt={p.caption} width={p.w} height={p.h} className="size-full object-cover" />
    </button>
  );
}

const Small = ({ list, caption }: { list: SnapPhoto[]; caption: string }) => list.length === 0 ? null : (
  <div className="mt-2 flex flex-wrap gap-2">{list.map((p, i) => <div key={p.id} className="w-24"><Pic items={wrap(list, caption)} index={i} className="aspect-square" /></div>)}</div>
);

/** Fixed angles side by side. A missing one keeps its place and shows the recorded reason. */
function Slots({ s, names, tones, captions }: { s: Snapshot; names: string[]; tones?: string[]; captions?: string[] }) {
  const t = useT();
  const name = (k: string) => t.slots[k as keyof typeof t.slots];
  const all = names.flatMap((n) => wrap(s.photos[n]?.slice(0, 1) ?? [], name(n)));
  return names.map((n, i) => {
    const p = s.photos[n]?.[0];
    return (
      <figure key={n} className="min-w-0">
        {p ? <Pic items={all} index={all.findIndex((x) => x.id === p.id)} />
          : <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-xl bg-wash p-3 text-center"><span className="font-semibold">{t.report.noPhoto}</span>{s.photoExceptions[n] && <span className="hint">{s.photoExceptions[n]}</span>}</div>}
        <figcaption className={`mt-2 font-semibold ${tones?.[i] ?? ""}`}>{captions?.[i] ?? name(n)}</figcaption>
      </figure>
    );
  });
}

/** The report itself. The staff preview, the customer page and the printout all use this one view. */
export function ReportView({ s, version, publishedAt, photoBase, qr }: {
  s: Snapshot; version: number; publishedAt: number | null; photoBase: string; qr?: string;
}) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState<{ items: ViewPhoto[]; index: number } | null>(null);
  const sep = lang === "zh" ? "、" : ", ";
  const inspectionOnly = s.outcome === "inspection_only";
  const conditions = (r: ReadingData | null) => r && [
    r.rpm !== null && `${showNumber(r.rpm)} rpm`, r.airMode && C.label(C.AIR_MODES, r.airMode, lang),
    r.fanSpeed && `${t.reading.fan} ${C.label(C.FAN_SPEEDS, r.fanSpeed, lang)}`,
  ].filter(Boolean).join(sep);
  const rows = ([["vent", "ventC", "°C"], ["ambient", "ambientC", "°C"], ["low", "lowPsi", "psi"], ["high", "highPsi", "psi"]] as const)
    .filter(([, k]) => s.before?.[k] != null || s.after?.[k] != null);
  const cell = (r: ReadingData | null, k: "ventC" | "ambientC" | "lowPsi" | "highPsi", unit: string) => (r?.[k] == null ? "–" : `${r[k]} ${unit}`);
  const both = s.before?.ventC != null && s.after?.ventC != null;
  const gas = [
    s.gas.type && [t.vehicle.refrigerant, s.gas.type], s.gas.recoveredG !== null && [t.report.recovered, `${showNumber(s.gas.recoveredG)} g`],
    s.gas.chargedG !== null && [t.report.charged, `${showNumber(s.gas.chargedG)} g`],
    s.gas.oilAddedMl !== null && [t.report.oil, `${s.gas.oilAddedMl} ml ${s.gas.oilType}`.trim()],
  ].filter(Boolean) as [string, string][];
  const facts = [
    [t.report.date, showDate(s.visitAt, lang)], [t.report.technician, s.technician], [t.report.owner, s.ownerName],
    ...(s.vehicle.mileage !== null ? [[t.report.mileage, `${showNumber(s.vehicle.mileage)} km`]] : []),
    ...(s.vehicle.vinTail ? [["VIN", `…${s.vehicle.vinTail}`]] : []),
  ];
  const inspection = [...s.inspection].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  const damage = wrap(s.photos.condition ?? [], t.report.condition);
  const workPhotos = wrap(s.photos.work ?? [], t.slots.work);

  return (
    <Viewer value={{ base: photoBase, show: (items, index) => setOpen({ items, index }) }}><article>
      <style>{`@media print { @page { @bottom-left { content: "${s.shop.name.replace(/["\\<\r\n]/g, "")}  ${s.number}"; font: 9px sans-serif; color: #4d5d6d; } @bottom-right { content: "${t.report.page} " counter(page) " / " counter(pages); font: 9px sans-serif; color: #4d5d6d; } } }`}</style>

      <header className="flex items-start justify-between gap-4 pb-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo.webp" alt={s.shop.name} width={148} height={53} className="h-auto w-32 sm:w-37" />
        <div className="text-right">
          <p className="font-bold">{inspectionOnly ? t.report.inspectionTitle : t.report.title}</p>
          <p className="hint num">{s.number}</p>
          {version > 1 && publishedAt && <p className="hint">{t.publish.version(version)} · {t.report.updated(showDate(publishedAt, lang))}</p>}
        </div>
      </header>

      <div className="keep rounded-2xl bg-navy p-5 text-white sm:p-8">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2"><Plate value={s.vehicle.plate} className="text-2xl sm:text-3xl" />
          <span className="text-lg font-semibold">{s.vehicle.make} {s.vehicle.model} {s.vehicle.year}</span></p>
        <h1 className="mt-5 max-w-[24ch] break-words sm:text-5xl!">{s.conclusion}</h1>
        {both && (
          <div className="mt-7 flex flex-wrap items-end gap-x-5 gap-y-3 sm:gap-x-8">
            <div><p className="font-medium text-[#ffc4a8]">{t.report.ventBefore}</p><p className="display num text-5xl text-[#ff9668] sm:text-7xl">{s.before!.ventC}<span className="text-[0.55em]">°C</span></p></div>
            <ArrowRight className="mb-2 shrink-0 text-white/70 sm:mb-4" size={32} aria-hidden />
            <div><p className="font-medium text-[#bfe0ff]">{t.report.ventAfter}</p><p className="display num text-5xl text-[#7cc4ff] sm:text-7xl">{s.after!.ventC}<span className="text-[0.55em]">°C</span></p></div>
          </div>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-x-5 gap-y-4 py-7 sm:flex sm:flex-wrap sm:gap-x-10">
        {facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="hint">{k}</dt><dd className="num break-words font-semibold">{v}</dd></div>)}
      </dl>

      <section className="section">
        {(s.symptoms.length > 0 || s.symptomNote) && <>
          <h2>{t.report.symptoms}</h2>
          {s.symptoms.length > 0 && <p className="mt-2 font-medium">{s.symptoms.map((c) => C.label(C.SYMPTOMS, c, lang)).join(sep)}</p>}
          {s.symptomNote && <p className="mt-1 max-w-[68ch] whitespace-pre-line">{s.symptomNote}</p>}
        </>}
        <h2 className="mt-7 first:mt-0">{t.report.cause}</h2>
        <p className="mt-2 font-medium">{s.faults.map((c) => C.label(C.FAULTS, c, lang)).join(sep)}</p>
        {s.diagnosis && <p className="mt-1 max-w-[68ch] whitespace-pre-line">{s.diagnosis}</p>}
        {s.recommendation && <><h2 className="mt-7">{t.report.recommendation}</h2><p className="mt-2 max-w-[68ch] whitespace-pre-line">{s.recommendation}</p></>}
        <h2 className="mt-7">{t.report.work}</h2>
        {inspectionOnly ? <p className="mt-2">{t.report.noRepair}</p> : <>
          {s.works.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 font-medium marker:text-brand sm:columns-2">{s.works.map((c) => <li key={c}>{C.label(C.WORKS, c, lang)}</li>)}</ul>}
          {s.workNote && <p className="mt-3 max-w-[68ch] whitespace-pre-line">{s.workNote}</p>}
          {workPhotos.length > 0 && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{workPhotos.map((p, i) => <figure key={p.id}><Pic items={workPhotos} index={i} /></figure>)}</div>}
        </>}
      </section>

      <section className="section">
        <h2 className="mb-4">{t.report.engineBay}</h2>
        <div className={`grid gap-3 sm:gap-5 ${inspectionOnly ? "max-w-md print:max-w-[38%]" : "grid-cols-2 print:max-w-[76%]"}`}>
          {inspectionOnly ? <Slots s={s} names={["engine_before"]} captions={[t.report.engineBay]} />
            : <Slots s={s} names={["engine_before", "engine_after"]} tones={["text-hot", "text-brand"]} captions={[t.report.before, t.report.after]} />}
        </div>
      </section>

      {(rows.length > 0 || gas.length > 0) && (
        <section className="section">
          {rows.length > 0 && <>
            <h2>{inspectionOnly ? t.reading.conditions : t.report.results}</h2>
            <table className="num mt-3 w-full max-w-2xl text-left">
              {!inspectionOnly && <thead><tr className="border-b border-line"><th className="py-2.5"><span className="sr-only">{t.report.results}</span></th><th className="py-2.5 pr-3 text-hot">{t.report.before}</th><th className="py-2.5 text-brand">{t.report.after}</th></tr></thead>}
              <tbody>
                {rows.map(([name, k, unit]) => (
                  <tr key={k} className="border-b border-line"><th scope="row" className="w-[30%] py-2.5 pr-3 font-normal">{t.reading[name]}</th><td className="py-2.5 pr-3 font-semibold">{cell(s.before, k, unit)}</td>{!inspectionOnly && <td className="py-2.5 font-semibold">{cell(s.after, k, unit)}</td>}</tr>
                ))}
                {(conditions(s.before) || conditions(s.after)) && (
                  <tr className="border-b border-line align-top"><th scope="row" className="w-[30%] py-2.5 pr-3 font-normal">{t.reading.conditions}</th><td className="py-2.5 pr-3">{conditions(s.before) || "–"}</td>{!inspectionOnly && <td className="py-2.5">{conditions(s.after) || "–"}</td>}</tr>
                )}
              </tbody>
            </table>
            <p className="hint mt-3 max-w-[68ch]">{t.report.readingNote}</p>
          </>}
          {gas.length > 0 && <div className="keep mt-7 first:mt-0"><h2>{t.report.gas}</h2>
            <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">{gas.map(([k, v]) => <div key={k}><dt className="hint">{k}</dt><dd className="num font-semibold">{v}</dd></div>)}</dl></div>}
        </section>
      )}

      {s.parts.length > 0 && (
        <section className="section">
          <h2>{t.report.parts}</h2>
          <ul className="mt-2 divide-y divide-line">
            {s.parts.map((p, i) => (
              <li key={i} className="gap-x-8 gap-y-3 py-4 sm:grid sm:grid-cols-[1fr_auto]">
                <div>
                  <p className="text-lg font-semibold">{p.name}{p.qty > 1 && ` × ${p.qty}`}</p>
                  <p className="hint">{[p.brand, p.partNo, p.grade && C.label(C.GRADES, p.grade, lang)].filter(Boolean).join(" · ")}</p>
                  <p className="mt-1">{t.report.warranty}: <span className="font-semibold">{p.warrantyMonths ? t.report.warrantyUntil(showDate(addMonths(s.completedAt, p.warrantyMonths), lang), t.report.months(p.warrantyMonths)) : t.report.noWarranty}</span></p>
                </div>
                <div className="mt-3 flex gap-5 sm:mt-0">
                  {p.oldPhotos.length > 0 && <div><p className="hint">{t.repair.oldPart}</p><Small list={p.oldPhotos} caption={`${p.name}: ${t.repair.oldPart}`} /></div>}
                  {p.newPhotos.length > 0 && <div><p className="hint">{t.repair.newPart}</p><Small list={p.newPhotos} caption={`${p.name}: ${t.repair.newPart}`} /></div>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <h2>{inspectionOnly ? t.report.inspection : t.report.inspectionBefore}</h2>
        <ul className="mt-2 gap-x-10 sm:grid sm:grid-cols-2">
          {inspection.map((i) => (
            <li key={i.component} className="border-b border-line py-3">
              <div className="flex items-center justify-between gap-3"><span className="font-semibold">{C.label(C.COMPONENTS, i.component, lang)}</span><InspectionTag status={i.status} t={t} /></div>
              {i.note && <p className="mt-1">{i.note}</p>}
              <Small list={i.photos} caption={C.label(C.COMPONENTS, i.component, lang)} />
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2 className="mb-4">{t.report.carPhotos}</h2>
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4"><Slots s={s} names={[...C.CORNER_SLOTS]} /></div>
        {(s.conditionNote || damage.length > 0) && <div className="mt-6">
          <h3 className="text-lg font-bold">{t.report.condition}</h3>
          {s.conditionNote && <p className="mt-1 max-w-[68ch] whitespace-pre-line">{s.conditionNote}</p>}
          <Small list={s.photos.condition ?? []} caption={t.report.condition} />
        </div>}
      </section>

      {(s.careAdvice || s.nextCheckDate) && (
        <section className="section keep">
          {s.careAdvice && <><h2>{t.report.care}</h2><p className="mt-2 max-w-[68ch] whitespace-pre-line">{s.careAdvice}</p></>}
          {s.nextCheckDate && <p className="mt-4 text-lg">{t.report.nextCheck}: <span className="font-bold">{showDay(s.nextCheckDate, lang)}</span></p>}
        </section>
      )}

      {s.history.length > 0 && (
        <section className="section">
          <h2>{t.report.history}</h2>
          <ul className="mt-2 divide-y divide-line">
            {s.history.map((h) => (
              <li key={h.number} className="py-3 sm:grid sm:grid-cols-[10rem_1fr]">
                <p className="num font-semibold">{showDate(h.visitAt, lang)}{h.mileage !== null && <span className="hint block font-normal">{showNumber(h.mileage)} km</span>}</p>
                <div><p>{h.faults.map((c) => C.label(C.FAULTS, c, lang)).join(sep)}</p>{h.works.length > 0 && <p className="hint">{h.works.map((c) => C.label(C.WORKS, c, lang)).join(sep)}</p>}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="section keep flex items-start justify-between gap-6">
        <div>
          {s.shop.warranty[lang] && <div className="mb-5"><h2>{t.report.warranty}</h2><p className="mt-2 max-w-[68ch] whitespace-pre-line">{s.shop.warranty[lang]}</p></div>}
          <p className="font-bold">{s.shop.name}</p>
          {s.shop.address && <p className="mt-1 flex gap-2"><MapPin size={18} className="mt-1 shrink-0 text-muted" aria-hidden />{s.shop.address}</p>}
          {s.shop.phone && <p className="num mt-1 flex gap-2"><Phone size={18} className="mt-1 shrink-0 text-muted" aria-hidden /><a href={`tel:+${s.shop.phone}`}>{showPhone(s.shop.phone)}</a></p>}
        </div>
        {qr && <div className="print-only w-28 shrink-0 text-center"><div dangerouslySetInnerHTML={{ __html: qr }} /><p>{t.report.scan}</p></div>}
      </footer>

      {open && <Lightbox items={open.items} index={open.index} base={photoBase} onClose={() => setOpen(null)} />}
    </article></Viewer>
  );
}
