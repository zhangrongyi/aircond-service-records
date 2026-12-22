"use client";
import { useState } from "react";
import { api, errorCode } from "@/lib/api";
import { useT } from "./lang";

export function LoginForm() {
  const t = useT();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form className="my-auto space-y-5 py-10" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setBusy(true); setError("");
      try { await api("/api/login", "POST", { username: f.get("username"), password: f.get("password") }); location.assign("/"); }
      catch (err) { setError(errorCode(err)); setBusy(false); }
    }}>
      <h1>{t.login.title}</h1>
      <div><label className="label" htmlFor="username">{t.login.username}</label>
        <input className="input" id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required /></div>
      <div><label className="label" htmlFor="password">{t.login.password}</label>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required /></div>
      {error && <p role="alert" className="error">{t.errors[error] ?? t.errors.unknown}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{t.login.submit}</button>
    </form>
  );
}
