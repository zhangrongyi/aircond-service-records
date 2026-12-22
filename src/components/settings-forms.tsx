"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { dict, LANGS } from "@/i18n";
import { api, errorCode } from "@/lib/api";
import type { User } from "@/lib/auth";
import { showPhone } from "@/lib/format";
import type { Shop } from "@/lib/settings";
import { Choice, Field, TextField } from "./fields";
import { useT } from "./lang";

type Role = "owner" | "technician";

export function SettingsForms({ me, users, shop: initial }: { me: string; users: User[]; shop: Shop }) {
  const t = useT();
  const router = useRouter();
  const [msg, setMsg] = useState<{ where: string; code: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [person, setPerson] = useState({ name: "", username: "", password: "", role: "technician" as Role });
  const [shop, setShop] = useState({ ...initial, phone: showPhone(initial.phone), whatsapp: showPhone(initial.whatsapp) });

  async function run(where: string, job: () => Promise<unknown>) {
    setMsg(null);
    try { await job(); setMsg({ where, code: "" }); router.refresh(); return true; } catch (e) { setMsg({ where, code: errorCode(e) }); return false; }
  }
  const note = (where: string) => msg?.where === where && (msg.code
    ? <p role="alert" className="error mt-4">{t.errors[msg.code] ?? t.errors.unknown}</p>
    : <p role="status" className="mt-4 font-semibold text-ok">{t.settings.saved}</p>);

  return (
    <>
      <section className="py-7">
        <h2>{t.settings.staff}</h2>
        <ul className="mt-3 divide-y divide-line">
          {users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1 basis-44"><p className="font-semibold">{u.name}{u.id === me && <span className="hint font-normal"> ({t.settings.you})</span>}</p>
                <p className="hint">{u.username} · {t.settings[u.role]}{!u.active && ` · ${t.settings.disabled}`}</p></div>
              <button type="button" className="btn btn-quiet" onClick={() => { setResetting(u.id); setPassword(""); setMsg(null); }}>{t.settings.resetPassword}</button>
              {u.id !== me && <button type="button" className={`btn ${u.active ? "btn-danger" : "btn-quiet"}`} onClick={() => run("staff", () => api(`/api/users/${u.id}`, "PATCH", { active: !u.active }))}>{u.active ? t.settings.disable : t.settings.enable}</button>}
              {resetting === u.id && (
                <form className="flex w-full flex-wrap items-end gap-2" onSubmit={async (e) => {
                  e.preventDefault();
                  if (await run("staff", () => api(`/api/users/${u.id}`, "PATCH", { password }))) { setResetting(null); if (u.id === me) location.assign("/login"); }
                }}>
                  <div className="flex-1 basis-56"><TextField label={t.settings.newPassword} hint={t.settings.passwordHint} type="password" autoComplete="new-password" value={password} onChange={setPassword} required /></div>
                  <button className="btn btn-navy">{t.common.save}</button><button type="button" className="btn btn-line" onClick={() => setResetting(null)}>{t.common.cancel}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {adding ? (
          <form className="mt-5 space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            if (await run("staff", () => api("/api/users", "POST", person))) { setAdding(false); setPerson({ name: "", username: "", password: "", role: "technician" }); }
          }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label={t.settings.name} value={person.name} onChange={(name) => setPerson({ ...person, name })} maxLength={60} autoComplete="off" required />
              <TextField label={t.settings.username} value={person.username} onChange={(username) => setPerson({ ...person, username })} autoCapitalize="none" autoComplete="off" maxLength={30} required />
              <TextField label={t.settings.password} hint={t.settings.passwordHint} type="password" autoComplete="new-password" value={person.password} onChange={(p) => setPerson({ ...person, password: p })} required />
              <Field label={t.settings.role}>{() => <Choice<Role> label={t.settings.role} value={person.role} onChange={(role) => setPerson({ ...person, role })} options={[{ value: "technician", label: t.settings.technician }, { value: "owner", label: t.settings.owner }]} />}</Field>
            </div>
            <div className="flex gap-2"><button className="btn btn-navy">{t.settings.addStaff}</button><button type="button" className="btn btn-line" onClick={() => setAdding(false)}>{t.common.cancel}</button></div>
          </form>
        ) : <button type="button" className="btn btn-line mt-4" onClick={() => { setAdding(true); setMsg(null); }}>{t.settings.addStaff}</button>}
        {note("staff")}
      </section>
      <section className="section">
        <h2>{t.settings.shop}</h2>
        <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); void run("shop", () => api("/api/settings", "PUT", shop)); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t.settings.shopName} value={shop.name} onChange={(name) => setShop({ ...shop, name })} required />
            <TextField label={t.settings.address} value={shop.address} onChange={(address) => setShop({ ...shop, address })} />
            <TextField label={t.settings.phone} type="tel" value={shop.phone} onChange={(phone) => setShop({ ...shop, phone })} />
            <TextField label={t.settings.whatsapp} type="tel" value={shop.whatsapp} onChange={(whatsapp) => setShop({ ...shop, whatsapp })} />
          </div>
          <h3 className="pt-3 text-lg font-bold">{t.settings.warranty}</h3>
          <p className="hint">{t.settings.warrantyHint}</p>
          {LANGS.map((l) => <TextField key={l} area label={dict(l).langName} value={shop.warranty[l]} onChange={(v) => setShop({ ...shop, warranty: { ...shop.warranty, [l]: v } })} />)}
          <button className="btn btn-navy">{t.common.save}</button>
          {note("shop")}
        </form>
      </section>
    </>
  );
}
