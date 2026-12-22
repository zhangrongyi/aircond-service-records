"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, errorCode } from "@/lib/api";
import { FAULTS, label } from "@/lib/catalog";
import { showDate, showPhone } from "@/lib/format";
import type { lookupPlate } from "@/lib/jobs";
import { Choice, NumberField } from "./fields";
import { useLang, useT } from "./lang";
import { Plate } from "./ui";
import { OwnerFields, VehicleFields, type OwnerValue, type VehicleValue } from "./vehicle-owner-fields";

type Found = ReturnType<typeof lookupPlate>;

export function NewJobForm({ initialPlate }: { initialPlate: string }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [plate, setPlate] = useState(initialPlate);
  const [found, setFound] = useState<Found | null>(null);
  const [vehicle, setVehicle] = useState<VehicleValue>({ make: "", model: "", year: null, vin: "", powertrain: "petrol", refrigerant: "" });
  const [owner, setOwner] = useState<OwnerValue>({ name: "", phone: "", lang });
  const [who, setWho] = useState<"same" | "new">("same");
  const [mileage, setMileage] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const auto = useRef(false);

  async function find(value: string) {
    setError("");
    try { setFound(await api<Found>(`/api/vehicles/lookup?plate=${encodeURIComponent(value)}`)); }
    catch (e) { setError(errorCode(e)); }
  }
  useEffect(() => { if (initialPlate && !auto.current) { auto.current = true; void find(initialPlate); } }, [initialPlate]);

  const known = found?.vehicle ? found : null;
  const needOwner = !known || who === "new";

  return (
    <div className="mx-auto max-w-2xl">
      <h1>{t.newJob.title}</h1>
      <form className="mt-6" onSubmit={(e) => { e.preventDefault(); void find(plate); }}>
        <label className="label" htmlFor="plate">{t.newJob.plate}</label>
        <div className="flex gap-2">
          <input id="plate" className="input text-2xl font-bold uppercase tracking-wide placeholder:font-normal placeholder:normal-case placeholder:tracking-normal" value={plate} placeholder={t.newJob.plateHint}
            onChange={(e) => { setPlate(e.target.value); setFound(null); }} autoCapitalize="characters" autoComplete="off" spellCheck={false} minLength={2} maxLength={16} required />
          <button className={`btn shrink-0 ${found ? "btn-line" : "btn-primary"}`}>{t.newJob.find}</button>
        </div>
      </form>

      {known?.openJobId && (
        <div className="mt-6 rounded-2xl bg-warn-tint p-5">
          <p className="font-semibold">{t.newJob.openJob}</p>
          <Link href={`/jobs/${known.openJobId}`} className="btn btn-navy mt-4">{t.newJob.continueJob}</Link>
        </div>
      )}

      {found && !known?.openJobId && (
        <form className="mt-7" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setError("");
          try {
            const { id } = await api<{ id: string }>("/api/jobs", "POST", { plate: found.plate, mileage, ...(!known && { vehicle }), ...(needOwner && { owner }) });
            router.push(`/jobs/${id}`);
          } catch (err) { setError(errorCode(err)); setBusy(false); }
        }}>
          {known ? (
            <section className="rounded-2xl bg-tint p-5">
              <p className="font-semibold text-brand">{t.newJob.known}</p>
              <p className="mt-3 flex flex-wrap items-center gap-3"><Plate value={known.plate} className="text-2xl" /><span className="text-lg font-semibold">{known.vehicle.make} {known.vehicle.model} {known.vehicle.year}</span></p>
              <p className="mt-2">{known.owner.name}{known.owner.phone && ` · ${showPhone(known.owner.phone)}`}</p>
              {known.last && (
                <p className="hint mt-2">{t.newJob.visits(known.visits)} · {t.newJob.lastVisit} {showDate(known.last.at, lang)}
                  {known.last.faults.length > 0 && ` · ${known.last.faults.map((f) => label(FAULTS, f, lang)).join(lang === "zh" ? "、" : ", ")}`}</p>
              )}
              <Link href={`/vehicles/${known.vehicle.id}`} className="mt-3 inline-block font-semibold text-brand underline underline-offset-4">{t.vehicle.history}</Link>
            </section>
          ) : (
            <><p className="mb-5 font-medium">{t.newJob.unknown}</p><VehicleFields value={vehicle} onChange={(p) => setVehicle({ ...vehicle, ...p })} /></>
          )}
          <div className="mt-5 sm:max-w-xs"><NumberField label={t.vehicle.mileage} value={mileage} onChange={setMileage} unit="km" whole /></div>
          <section className="mt-7">
            <h2 className="mb-4">{t.owner.title}</h2>
            {known && <Choice label={t.owner.title} value={who} onChange={setWho} options={[{ value: "same", label: t.newJob.sameOwner }, { value: "new", label: t.newJob.newOwner }]} />}
            {known && who === "new" && <p className="hint my-4">{t.newJob.newOwnerNote}</p>}
            {needOwner && <OwnerFields value={owner} onChange={(p) => setOwner({ ...owner, ...p })} />}
          </section>
          {error && <p role="alert" className="error mt-5">{t.errors[error] ?? t.errors.unknown}</p>}
          <button className="btn btn-primary mt-7 w-full sm:w-auto" disabled={busy}>{t.newJob.create}</button>
        </form>
      )}
      {error && !found && <p role="alert" className="error mt-5">{t.errors[error] ?? t.errors.unknown}</p>}
    </div>
  );
}
