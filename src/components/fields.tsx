"use client";
import { Check } from "lucide-react";
import { useId, useState } from "react";
import type { Lang } from "@/i18n";
import { useLang, useT } from "./lang";

type Option = { code: string } & Record<Lang, string>;

export function Field({ label, hint, optional, children }: { label: string; hint?: string; optional?: boolean; children: (id: string) => React.ReactNode }) {
  const id = useId();
  const t = useT();
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>{label}{optional && <span className="hint font-normal"> ({t.common.optional})</span>}</label>
      {children(id)}
      {hint && <p className="hint mt-1.5">{hint}</p>}
    </div>
  );
}

type TextProps = { label: string; value: string; onChange: (v: string) => void; hint?: string; optional?: boolean; area?: boolean; required?: boolean } &
  Pick<React.InputHTMLAttributes<HTMLInputElement>, "type" | "inputMode" | "autoComplete" | "list" | "maxLength" | "autoCapitalize" | "placeholder" | "min">;
export function TextField({ label, value, onChange, hint, optional, area, ...rest }: TextProps) {
  return (
    <Field label={label} hint={hint} optional={optional}>
      {(id) => area
        ? <textarea id={id} className="input" value={value} maxLength={2000} onChange={(e) => onChange(e.target.value)} />
        : <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />}
    </Field>
  );
}

/** Keeps what was typed ("5." or "-") on screen and reports only complete numbers. */
export function NumberField({ label, value, onChange, unit, whole, hint, optional, required }: {
  label: string; value: number | null; onChange: (v: number | null) => void; unit?: string; whole?: boolean; hint?: string; optional?: boolean; required?: boolean;
}) {
  const [raw, setRaw] = useState(value === null ? "" : String(value));
  return (
    <Field label={label} hint={hint} optional={optional}>
      {(id) => (
        <div className="relative">
          <input id={id} className={`input num ${unit ? "pr-14" : ""}`} inputMode={whole ? "numeric" : "decimal"} value={raw} required={required} onChange={(e) => {
            const v = e.target.value.replace(",", whole ? "" : ".");
            if (!(whole ? /^\d*$/ : /^-?\d*\.?\d*$/).test(v)) return;
            setRaw(v);
            if (v === "") onChange(null);
            else if (/\d$/.test(v)) onChange(Number(v));
          }} />
          {unit && <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-muted" aria-hidden>{unit}</span>}
        </div>
      )}
    </Field>
  );
}

export function SelectField({ label, value, onChange, options, optional, required }: {
  label: string; value: string; onChange: (v: string) => void; options: Option[] | string[]; optional?: boolean; required?: boolean;
}) {
  const lang = useLang();
  const t = useT();
  return (
    <Field label={label} optional={optional}>
      {(id) => (
        <select id={id} className="input" value={value} required={required} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t.vehicle.select}</option>
          {options.map((o) => typeof o === "string" ? <option key={o}>{o}</option> : <option key={o.code} value={o.code}>{o[lang]}</option>)}
        </select>
      )}
    </Field>
  );
}

export function Chips({ label, options, value, onChange }: { label: string; options: Option[]; value: string[]; onChange: (v: string[]) => void }) {
  const lang = useLang();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.code);
        return (
          <button key={o.code} type="button" aria-pressed={on} className="chip" onClick={() => onChange(on ? value.filter((x) => x !== o.code) : [...value, o.code])}>
            {on && <Check size={18} strokeWidth={3} aria-hidden />}{o[lang]}
          </button>
        );
      })}
    </div>
  );
}

export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className="chip" onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
