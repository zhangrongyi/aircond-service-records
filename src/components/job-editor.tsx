"use client";
import { AlertTriangle, Check, CloudOff, Plus, ShieldCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, errorCode } from "@/lib/api";
import * as C from "@/lib/catalog";
import { showDate } from "@/lib/format";
import type { JobDetail, JobPatch, vehicleAlerts } from "@/lib/jobs";
import type { InspectionStatus, ReadingData } from "@/lib/report-types";
import { Chips, Choice, NumberField, SelectField, TextField } from "./fields";
import { useLang, useT } from "./lang";
import { PhotoSlot, PhotoStrip, type Photo, type PhotoStore } from "./photos";
import { Plate } from "./ui";
import { useAutosave } from "./use-autosave";
import { OwnerFields, VehicleFields, type OwnerValue } from "./vehicle-owner-fields";

const STEPS = ["intake", "diagnosis", "repair", "recheck"] as const;
type Step = (typeof STEPS)[number];
type Job = JobDetail["job"];
type PartRow = Pick<JobDetail["parts"][number], "id" | "name" | "brand" | "partNo" | "grade" | "qty" | "warrantyMonths">;
type Item = { status: InspectionStatus; note: string };
const EMPTY: ReadingData = { ambientC: null, ventC: null, lowPsi: null, highPsi: null, rpm: null, airMode: "", fanSpeed: "" };

export function JobEditor({ data, alerts, staff, canDelete, initialStep }: {
  data: JobDetail; alerts: ReturnType<typeof vehicleAlerts>; staff: { id: string; name: string }[]; canDelete: boolean; initialStep?: string;
}) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const { state, save, flush } = useAutosave(data.job.id);

  const [step, setStep] = useState<Step>(STEPS.find((s) => s === initialStep) ?? STEPS.find((s) => s === data.job.status) ?? "intake");
  const [job, setJob] = useState(data.job);
  const [vehicle, setVehicle] = useState(data.vehicle);
  const [owner, setOwner] = useState<OwnerValue>(data.owner);
  const [photos, setPhotos] = useState<Photo[]>(data.photos);
  const [partList, setParts] = useState<PartRow[]>(data.parts);
  const [items, setItems] = useState<Record<string, Item>>(() => Object.fromEntries(data.inspection.map((i) => [i.component, { status: i.status, note: i.note }])));
  const [reading, setReading] = useState(() => {
    const of = (phase: string): ReadingData => ({ ...EMPTY, ...data.readings.find((r) => r.phase === phase) });
    return { before: of("before"), after: of("after") };
  });

  // Required text is only sent once it has something in it, so clearing a name never saves a blank one.
  const filled = <T extends object>(p: T) => Object.fromEntries(Object.entries(p).filter(([k, v]) => !(["make", "model", "name"].includes(k) && !String(v).trim()))) as T;
  const set = (p: Partial<Job>) => { setJob((j) => ({ ...j, ...p })); save({ job: p as JobPatch["job"] }); };
  const setRead = (phase: "before" | "after", p: Partial<ReadingData>) => { setReading((r) => ({ ...r, [phase]: { ...r[phase], ...p } })); save({ readings: { [phase]: p } }); };
  const setItem = (code: string, p: Partial<Item>) => { setItems((x) => ({ ...x, [code]: { ...(x[code] ?? { status: "unchecked", note: "" }), ...p } })); save({ inspection: { [code]: p } }); };
  const setPart = (id: string, p: Partial<PartRow>) => { setParts((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x))); save({ parts: { [id]: p } }); };
  const setException = (slot: string, v: string) => { setJob((j) => ({ ...j, photoExceptions: { ...j.photoExceptions, [slot]: v } })); save({ photoExceptions: { [slot]: v } }); };

  const store: PhotoStore = useMemo(() => ({
    jobId: data.job.id, photos,
    onAdd: (p, single) => {
      setPhotos((l) => [...(single ? l.filter((x) => x.slot !== p.slot) : l), p]);
      setJob((j) => { const { [p.slot]: _, ...photoExceptions } = j.photoExceptions; return { ...j, photoExceptions }; });
    },
    onRemove: async (id) => {
      if (!confirm(t.photo.removeConfirm)) return false;
      try { await api(`/api/photos/${id}`, "DELETE"); } catch (e) { alert(t.errors[errorCode(e)] ?? t.errors.unknown); return false; }
      setPhotos((l) => l.filter((x) => x.id !== id));
      return true;
    },
  }), [data.job.id, photos, t]);

  function go(next: Step) {
    setStep(next);
    history.replaceState(null, "", `/jobs/${job.id}?step=${next}`);
    window.scrollTo({ top: 0 });
  }
  useEffect(() => { document.title = job.number; }, [job.number]);

  const at = STEPS.indexOf(step);
  const reached = job.status === "done" ? STEPS.length : STEPS.indexOf(job.status as Step);
  const slotsMissing = (list: readonly string[]) => list.some((s) => !photos.some((p) => p.slot === s) && !job.photoExceptions[s]);
  const doneSteps: Record<Step, boolean> = {
    intake: !slotsMissing(C.CORNER_SLOTS), diagnosis: !slotsMissing(["engine_before"]) && job.faults.length > 0,
    repair: job.outcome === "inspection_only" || job.works.length > 0 || !!job.workNote,
    recheck: !!job.conclusion && (job.outcome === "inspection_only" || !slotsMissing(["engine_after"])),
  };
  const slot = (s: string) => <PhotoSlot key={s} store={store} slot={s} name={t.slots[s as keyof typeof t.slots]} exception={job.photoExceptions[s] ?? ""} onException={(v) => setException(s, v)} />;
  const recurring = alerts.recurring.filter((r) => job.faults.includes(r.fault));

  return (
    <div className="mx-auto max-w-3xl pb-24">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="sr-only">{job.number}</h1>
        <Plate value={vehicle.plate} className="text-3xl" />
        <div className="order-3 w-full min-w-0 sm:order-none sm:w-auto sm:flex-1"><p className="truncate text-lg font-semibold">{vehicle.make} {vehicle.model}</p><p className="hint num">{job.number}</p></div>
        <span className="ml-auto"><SaveStatus state={state} retry={() => void flush()} /></span>
      </header>

      <nav aria-label={t.jobs.title} className="sticky top-0 z-10 -mx-4 mt-5 border-b border-line bg-white px-4 md:mx-0 md:px-0">
        <ol className="flex">
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1">
              <button type="button" aria-current={s === step ? "step" : undefined} onClick={() => go(s)}
                className={`flex min-h-13 w-full items-center justify-center gap-1.5 border-b-3 px-1 font-semibold ${s === step ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>
                {doneSteps[s] && i <= reached && <Check size={17} strokeWidth={3} className="text-ok" aria-hidden />}{t.steps[s]}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {alerts.warranties.length > 0 && (step === "intake" || step === "diagnosis") && (
        <aside className="mt-5 flex gap-3 rounded-2xl bg-ok-tint p-4">
          <ShieldCheck className="mt-0.5 shrink-0 text-ok" size={22} aria-hidden />
          <div><p className="font-semibold text-ok">{t.vehicle.underWarranty}</p>
            <ul>{alerts.warranties.map((w) => <li key={w.id}>{w.name}: {t.vehicle.warrantyUntil(showDate(w.until, lang))}</li>)}</ul></div>
        </aside>
      )}

      {step === "intake" && <>
        <Section title={t.intake.symptoms} first>
          <Chips label={t.intake.symptoms} options={C.SYMPTOMS} value={job.symptoms} onChange={(symptoms) => set({ symptoms })} />
          <div className="mt-5"><TextField area label={t.intake.symptomNote} optional value={job.symptomNote} onChange={(symptomNote) => set({ symptomNote })} /></div>
        </Section>
        <Section title={t.intake.photos}><div className="grid grid-cols-2 gap-x-4 gap-y-6">{C.CORNER_SLOTS.map(slot)}</div></Section>
        <Section title={t.intake.condition}>
          <TextField area label={t.intake.conditionNote} optional value={job.conditionNote} onChange={(conditionNote) => set({ conditionNote })} />
          <div className="mt-4"><p className="label">{t.intake.conditionPhotos}</p><PhotoStrip store={store} slot="condition" name={t.intake.conditionPhotos} /></div>
        </Section>
        <Section title={t.intake.details}>
          <div className="mb-5 grid gap-4 sm:grid-cols-2">
            <NumberField label={t.vehicle.mileage} value={job.mileage} onChange={(mileage) => set({ mileage })} unit="km" whole />
            <SelectField label={t.job.technician} value={job.technicianId} onChange={(technicianId) => technicianId && set({ technicianId })}
              options={staff.map((s) => ({ code: s.id, en: s.name, ms: s.name, zh: s.name }))} required />
          </div>
          <VehicleFields value={vehicle} onChange={(p) => { setVehicle({ ...vehicle, ...p }); const f = filled(p); if (Object.keys(f).length) save({ vehicle: f }); }} />
          <OwnerSection jobId={job.id} owner={owner} onEdit={(p) => { setOwner({ ...owner, ...p }); const f = filled(p); if (Object.keys(f).length) save({ owner: f }); }}
            before={flush} onChanged={setOwner} />
        </Section>
      </>}

      {step === "diagnosis" && <>
        <Section title={t.diagnosis.engine} first><div className="max-w-md">{slot("engine_before")}</div></Section>
        <Section title={t.diagnosis.readings}><Readings value={reading.before} onChange={(p) => setRead("before", p)} /></Section>
        <Section title={t.diagnosis.inspection}>
          <ul className="divide-y divide-line">
            {C.componentsFor(vehicle.powertrain).map((c) => {
              const it = items[c.code] ?? { status: "unchecked" as const, note: "" };
              const detail = it.status === "attention" || it.status === "action" || !!it.note || photos.some((p) => p.slot === `component:${c.code}`);
              return (
                <li key={c.code} className="py-4">
                  <p className="mb-2 font-semibold">{c[lang]}</p>
                  <div role="radiogroup" aria-label={c[lang]} className="grid grid-cols-4 gap-1 rounded-xl bg-wash p-1">
                    {(["ok", "attention", "action", "unchecked"] as const).map((s) => (
                      <button key={s} type="button" role="radio" aria-checked={it.status === s} onClick={() => setItem(c.code, { status: s })}
                        className={`min-h-12 rounded-lg px-1 text-[0.9375rem] font-semibold leading-tight ${it.status === s ? { ok: "bg-ok text-white", attention: "bg-[#ffc94d] text-ink", action: "bg-bad text-white", unchecked: "bg-white text-ink shadow-sm" }[s] : "text-muted hover:text-ink"}`}>
                        {t.inspection[s]}
                      </button>
                    ))}
                  </div>
                  {detail && <div className="mt-3 space-y-3">
                    <input className="input" aria-label={`${t.diagnosis.note}: ${c[lang]}`} placeholder={t.diagnosis.note} value={it.note} maxLength={500} onChange={(e) => setItem(c.code, { note: e.target.value })} />
                    <PhotoStrip store={store} slot={`component:${c.code}`} name={c[lang]} />
                  </div>}
                </li>
              );
            })}
          </ul>
          <button type="button" className="btn btn-line mt-3" onClick={() => {
            for (const c of C.componentsFor(vehicle.powertrain)) if ((items[c.code]?.status ?? "unchecked") === "unchecked") setItem(c.code, { status: "ok" });
          }}><Check size={20} aria-hidden />{t.diagnosis.markAllOk}</button>
        </Section>
        <Section title={t.diagnosis.faults}>
          <Chips label={t.diagnosis.faults} options={C.FAULTS} value={job.faults} onChange={(faults) => set({ faults })} />
          {recurring.length > 0 && (
            <div role="status" className="mt-4 flex gap-3 rounded-2xl bg-warn-tint p-4">
              <AlertTriangle className="mt-0.5 shrink-0 text-warn" size={22} aria-hidden />
              <div><p className="font-semibold text-warn">{t.vehicle.recurring}</p>
                <ul>{recurring.map((r) => <li key={r.fault}><Link className="underline underline-offset-4" href={`/jobs/${r.jobId}/report`}>{t.vehicle.recurringHint(C.label(C.FAULTS, r.fault, lang), showDate(r.at, lang))}</Link></li>)}</ul></div>
            </div>
          )}
          <div className="mt-5 space-y-5">
            <TextField area label={t.diagnosis.explain} hint={t.diagnosis.explainHint} value={job.diagnosis} onChange={(diagnosis) => set({ diagnosis })} />
            <TextField area label={t.diagnosis.recommendation} optional value={job.recommendation} onChange={(recommendation) => set({ recommendation })} />
          </div>
        </Section>
      </>}

      {step === "repair" && <>
        <Section title={t.repair.outcome} first>
          <Choice label={t.repair.outcome} value={job.outcome} onChange={(outcome) => set({ outcome })}
            options={(["repaired", "inspection_only"] as const).map((v) => ({ value: v, label: t.repair[v] }))} />
          {job.outcome === "inspection_only" && <p className="mt-4 font-medium">{t.repair.inspectionOnlyHint}</p>}
        </Section>
        {job.outcome === "repaired" && <>
          <Section title={t.repair.works}>
            <Chips label={t.repair.works} options={C.WORKS} value={job.works} onChange={(works) => set({ works })} />
            <div className="mt-5"><TextField area label={t.repair.workNote} optional value={job.workNote} onChange={(workNote) => set({ workNote })} /></div>
            <div className="mt-4"><p className="label">{t.repair.workPhotos}</p><PhotoStrip store={store} slot="work" name={t.repair.workPhotos} /></div>
          </Section>
          <Section title={t.repair.parts}>
            {partList.length === 0 && <p className="hint mb-4">{t.repair.noParts}</p>}
            <ul className="space-y-8">
              {partList.map((p) => (
                <li key={p.id} className="space-y-4 border-b border-line pb-8">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label={t.repair.partName} value={p.name} onChange={(name) => setPart(p.id, { name })} maxLength={80} />
                    <TextField label={t.repair.brand} optional value={p.brand} onChange={(brand) => setPart(p.id, { brand })} maxLength={60} />
                    <TextField label={t.repair.partNo} optional value={p.partNo} onChange={(partNo) => setPart(p.id, { partNo })} maxLength={60} />
                    <SelectField label={t.repair.grade} optional value={p.grade} onChange={(grade) => setPart(p.id, { grade })} options={C.GRADES} />
                    <NumberField label={t.repair.qty} value={p.qty} onChange={(qty) => qty && setPart(p.id, { qty })} whole />
                    <NumberField label={t.repair.warranty} optional value={p.warrantyMonths} onChange={(warrantyMonths) => setPart(p.id, { warrantyMonths })} whole />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><p className="label">{t.repair.oldPart}</p><PhotoStrip store={store} slot={`part_old:${p.id}`} name={t.repair.oldPart} /></div>
                    <div><p className="label">{t.repair.newPart}</p><PhotoStrip store={store} slot={`part_new:${p.id}`} name={t.repair.newPart} /></div>
                  </div>
                  <button type="button" className="btn btn-danger -ml-3" onClick={() => {
                    if (!confirm(t.repair.removePart)) return;
                    setParts((l) => l.filter((x) => x.id !== p.id)); save({ parts: { [p.id]: null } });
                  }}><Trash2 size={18} aria-hidden />{t.common.remove}</button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-line mt-4" onClick={() => {
              const row: PartRow = { id: uuid(), name: "", brand: "", partNo: "", grade: "", qty: 1, warrantyMonths: null };
              const { id, ...rest } = row;
              setParts((l) => [...l, row]); save({ parts: { [id]: rest } });
            }}><Plus size={20} aria-hidden />{t.repair.addPart}</button>
          </Section>
          <Section title={t.repair.gas}>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label={t.vehicle.refrigerant} value={job.refrigerantType} onChange={(refrigerantType) => set({ refrigerantType })} options={C.REFRIGERANTS} />
              <span className="hidden sm:block" />
              <NumberField label={t.repair.recovered} value={job.recoveredG} onChange={(recoveredG) => set({ recoveredG })} unit="g" whole />
              <NumberField label={t.repair.charged} value={job.chargedG} onChange={(chargedG) => set({ chargedG })} unit="g" whole />
              <TextField label={t.repair.oilType} optional value={job.oilType} onChange={(oilType) => set({ oilType })} maxLength={40} />
              <NumberField label={t.repair.oilAdded} optional value={job.oilAddedMl} onChange={(oilAddedMl) => set({ oilAddedMl })} unit="ml" whole />
            </div>
          </Section>
        </>}
      </>}

      {step === "recheck" && <>
        {job.outcome === "repaired" && <>
          <Section title={t.recheck.engine} first><div className="max-w-md">{slot("engine_after")}</div></Section>
          <Section title={t.recheck.readings}>
            <p className="hint mb-4">{t.reading.sameConditions}</p>
            <Readings value={reading.after} compare={reading.before} onChange={(p) => setRead("after", p)} />
          </Section>
        </>}
        <Section title={t.report.title} first={job.outcome !== "repaired"}>
          <div className="space-y-5">
            <TextField label={t.recheck.conclusion} hint={t.recheck.conclusionHint} value={job.conclusion} onChange={(conclusion) => set({ conclusion })} maxLength={300} />
            <TextField area label={t.recheck.care} optional value={job.careAdvice} onChange={(careAdvice) => set({ careAdvice })} />
            <div className="sm:max-w-xs"><TextField label={t.recheck.nextCheck} optional type="date" value={job.nextCheckDate} onChange={(nextCheckDate) => set({ nextCheckDate })} /></div>
          </div>
        </Section>
      </>}

      {canDelete && step === "intake" && <div className="section"><DeleteJob id={job.id} /></div>}

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-3xl gap-3 px-4 py-3">
          {at > 0 && <button type="button" className="btn btn-line" onClick={() => go(STEPS[at - 1])}>{t.common.back}</button>}
          <button type="button" className="btn btn-primary ml-auto flex-1 sm:flex-none sm:px-10" onClick={async () => {
            const next = STEPS[at + 1];
            if (next) {
              if (job.status !== "done" && at + 1 > reached) set({ status: next });
              go(next);
            } else if (await flush()) router.push(`/jobs/${job.id}/report`);
          }}>{at === STEPS.length - 1 ? t.steps.preview : t.steps.next}</button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, first, children }: { title: string; first?: boolean; children: React.ReactNode }) {
  return <section className={first ? "py-7" : "section"}><h2 className="mb-4">{title}</h2>{children}</section>;
}

/** crypto.randomUUID only exists on HTTPS pages; the shop's local Wi-Fi address is plain HTTP. */
function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
}

function SaveStatus({ state, retry }: { state: ReturnType<typeof useAutosave>["state"]; retry: () => void }) {
  const t = useT();
  if (state.kind === "error") return <button type="button" role="alert" className="tag tag-action whitespace-normal text-left" onClick={retry}>{t.errors[state.code] ?? t.errors.unknown}</button>;
  return (
    <span role="status" className={`inline-flex items-center gap-1.5 text-[0.9375rem] font-medium ${state.kind === "failed" ? "text-bad" : "text-muted"}`}>
      {state.kind === "saved" && <Check size={17} className="text-ok" aria-hidden />}{state.kind === "failed" && <CloudOff size={17} aria-hidden />}{t.save[state.kind]}
    </span>
  );
}

function Readings({ value: v, onChange, compare }: { value: ReadingData; onChange: (p: Partial<ReadingData>) => void; compare?: ReadingData }) {
  const t = useT();
  const lang = useLang();
  const was = (n: number | null | undefined, unit: string) => (n == null ? undefined : `${t.report.before}: ${n} ${unit}`);
  const wasText = compare && [compare.rpm && `${compare.rpm} rpm`, compare.airMode && C.label(C.AIR_MODES, compare.airMode, lang), compare.fanSpeed && `${t.reading.fan} ${C.label(C.FAN_SPEEDS, compare.fanSpeed, lang)}`].filter(Boolean).join(" · ");
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <NumberField label={t.reading.vent} value={v.ventC} onChange={(ventC) => onChange({ ventC })} unit="°C" hint={was(compare?.ventC, "°C")} />
        <NumberField label={t.reading.ambient} value={v.ambientC} onChange={(ambientC) => onChange({ ambientC })} unit="°C" hint={was(compare?.ambientC, "°C")} />
        <NumberField label={t.reading.low} value={v.lowPsi} onChange={(lowPsi) => onChange({ lowPsi })} unit="psi" hint={was(compare?.lowPsi, "psi")} />
        <NumberField label={t.reading.high} value={v.highPsi} onChange={(highPsi) => onChange({ highPsi })} unit="psi" hint={was(compare?.highPsi, "psi")} />
      </div>
      <h3 className="mb-3 mt-6 font-semibold">{t.reading.conditions}</h3>
      {wasText && <p className="hint mb-3">{t.report.before}: {wasText}</p>}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <NumberField label={t.reading.rpm} value={v.rpm} onChange={(rpm) => onChange({ rpm })} unit="rpm" whole />
        <SelectField label={t.reading.airMode} value={v.airMode} onChange={(airMode) => onChange({ airMode })} options={C.AIR_MODES} />
        <SelectField label={t.reading.fan} value={v.fanSpeed} onChange={(fanSpeed) => onChange({ fanSpeed })} options={C.FAN_SPEEDS} />
      </div>
    </>
  );
}

function OwnerSection({ jobId, owner, onEdit, before, onChanged }: {
  jobId: string; owner: OwnerValue; onEdit: (p: Partial<OwnerValue>) => void; before: () => Promise<boolean>; onChanged: (o: OwnerValue) => void;
}) {
  const t = useT();
  const [next, setNext] = useState<OwnerValue | null>(null);
  const [error, setError] = useState("");
  return (
    <div className="mt-8">
      <h3 className="mb-4 text-lg font-bold">{t.owner.title}</h3>
      {next ? (
        <form onSubmit={async (e) => {
          e.preventDefault(); setError("");
          if (!(await before())) return;
          try { await api(`/api/jobs/${jobId}/owner`, "POST", next); onChanged(next); setNext(null); } catch (err) { setError(errorCode(err)); }
        }}>
          <p className="hint mb-4">{t.newJob.newOwnerNote}</p>
          <OwnerFields value={next} onChange={(p) => setNext({ ...next, ...p })} />
          {error && <p role="alert" className="error mt-4">{t.errors[error] ?? t.errors.unknown}</p>}
          <div className="mt-5 flex gap-3"><button className="btn btn-navy">{t.common.save}</button><button type="button" className="btn btn-line" onClick={() => setNext(null)}>{t.common.cancel}</button></div>
        </form>
      ) : <>
        <OwnerFields value={owner} onChange={onEdit} />
        <button type="button" className="btn btn-quiet -ml-3 mt-3" onClick={() => setNext({ name: "", phone: "", lang: owner.lang })}>{t.newJob.newOwner}</button>
      </>}
    </div>
  );
}

function DeleteJob({ id }: { id: string }) {
  const t = useT();
  return <button type="button" className="btn btn-danger -ml-3" onClick={async () => {
    if (!confirm(t.job.deleteConfirm)) return;
    try { await api(`/api/jobs/${id}`, "DELETE"); location.assign("/"); } catch (e) { alert(t.errors[errorCode(e)] ?? t.errors.unknown); }
  }}><Trash2 size={20} aria-hidden />{t.job.delete}</button>;
}
