"use client";
import { dict, LANGS, type Lang } from "@/i18n";
import { MAKES, POWERTRAINS, REFRIGERANTS } from "@/lib/catalog";
import { Choice, Field, NumberField, SelectField, TextField } from "./fields";
import { useT } from "./lang";

export type VehicleValue = { make: string; model: string; year: number | null; vin: string; powertrain: "petrol" | "diesel" | "hybrid" | "ev"; refrigerant: string };
export type OwnerValue = { name: string; phone: string; lang: Lang };

export function VehicleFields({ value: v, onChange }: { value: VehicleValue; onChange: (p: Partial<VehicleValue>) => void }) {
  const t = useT();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField label={t.vehicle.make} value={v.make} onChange={(make) => onChange({ make })} list="makes" maxLength={40} required />
      <datalist id="makes">{MAKES.map((m) => <option key={m} value={m} />)}</datalist>
      <TextField label={t.vehicle.model} value={v.model} onChange={(model) => onChange({ model })} maxLength={60} required />
      <NumberField label={t.vehicle.year} value={v.year} onChange={(year) => onChange({ year })} whole optional />
      <SelectField label={t.vehicle.powertrain} value={v.powertrain} onChange={(p) => p && onChange({ powertrain: p as VehicleValue["powertrain"] })} options={POWERTRAINS} required />
      <SelectField label={t.vehicle.refrigerant} value={v.refrigerant} onChange={(refrigerant) => onChange({ refrigerant })} options={REFRIGERANTS} optional />
      <TextField label={t.vehicle.vin} value={v.vin} onChange={(vin) => onChange({ vin })} autoCapitalize="characters" maxLength={30} optional />
    </div>
  );
}

export function OwnerFields({ value: v, onChange }: { value: OwnerValue; onChange: (p: Partial<OwnerValue>) => void }) {
  const t = useT();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField label={t.owner.name} value={v.name} onChange={(name) => onChange({ name })} maxLength={80} autoComplete="off" required />
      <TextField label={t.owner.phone} value={v.phone} onChange={(phone) => onChange({ phone })} type="tel" inputMode="tel" maxLength={30} autoComplete="off" />
      <Field label={t.owner.lang}>{() => (
        <Choice label={t.owner.lang} value={v.lang} onChange={(lang) => onChange({ lang })} options={LANGS.map((l) => ({ value: l, label: dict(l).langName }))} />
      )}</Field>
    </div>
  );
}
