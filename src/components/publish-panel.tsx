"use client";
import { Check, Copy, ExternalLink, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorCode } from "@/lib/api";
import type { publishIssues } from "@/lib/jobs";
import { useT } from "./lang";

export function PublishPanel({ jobId, issues, version, changed, url, lanOnly, linkOff, phone, message, owner, qr }: {
  jobId: string; issues: ReturnType<typeof publishIssues>; version: number; changed: boolean; url: string; lanOnly: boolean; linkOff: boolean;
  phone: string; message: string; owner: boolean; qr: string;
}) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const call = async (path: string, method: string) => {
    setBusy(true); setError("");
    try { await api(`/api/jobs/${jobId}/${path}`, method); router.refresh(); window.scrollTo({ top: 0 }); } catch (e) { setError(errorCode(e)); }
    setBusy(false);
  };
  async function copy() {
    // The clipboard API is unavailable on plain-HTTP Wi-Fi addresses, so fall back to selecting the text.
    try { await navigator.clipboard.writeText(url); }
    catch { const el = document.getElementById("report-url") as HTMLInputElement; el.select(); document.execCommand("copy"); }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  const canPublish = !version || changed;

  return (
    <section className="mt-5 space-y-5">
      {changed && <p className="rounded-2xl bg-warn-tint p-4 font-medium">{t.publish.changed}</p>}
      {canPublish && (issues.length > 0 ? (
        <div className="rounded-2xl bg-warn-tint p-5">
          <p className="text-lg font-bold">{t.recheck.notReady}</p>
          <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
            {issues.map((i) => (
              <li key={i.code + i.slot}><Link className="flex min-h-11 items-center font-semibold underline underline-offset-4" href={`/jobs/${jobId}?step=${i.step}`}>
                {i.code === "photo" ? t.issues.photo(t.slots[i.slot!]) : t.issues[i.code]}</Link></li>
            ))}
          </ul>
        </div>
      ) : <button type="button" className="btn btn-primary w-full sm:w-auto sm:px-10" disabled={busy} onClick={() => call("publish", "POST")}>{version ? t.publish.republish : t.publish.publish}</button>)}

      {url && (
        <div className="grid gap-6 rounded-2xl bg-tint p-5 sm:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-semibold text-ok"><Check size={20} strokeWidth={3} aria-hidden />{t.publish.published} · {t.publish.version(version)}</p>
            <input id="report-url" className="input mt-3" readOnly value={url} aria-label={t.job.share} onFocus={(e) => e.target.select()} />
            {lanOnly && <p className="mt-3 font-medium text-warn">{t.publish.lan}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {phone && <a className="btn btn-wa" href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><MessageCircle size={20} aria-hidden />{t.publish.whatsapp}</a>}
              <button type="button" className="btn btn-line" onClick={copy}>{copied ? <Check size={20} aria-hidden /> : <Copy size={20} aria-hidden />}<span aria-live="polite">{copied ? t.publish.copied : t.publish.copy}</span></button>
              <a className="btn btn-line" href={url} target="_blank" rel="noreferrer"><ExternalLink size={20} aria-hidden />{t.publish.open}</a>
            </div>
            {!phone && <p className="hint mt-3">{t.publish.noPhone}</p>}
            {owner && <button type="button" className="btn btn-danger -ml-3 mt-3" disabled={busy} onClick={() => confirm(t.publish.revokeConfirm) && call("link", "DELETE")}>{t.publish.revoke}</button>}
          </div>
          <figure className="w-36 text-center"><div className="rounded-lg bg-white p-1" dangerouslySetInnerHTML={{ __html: qr }} /><figcaption className="hint mt-1">{t.publish.qr}</figcaption></figure>
        </div>
      )}
      {linkOff && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-wash p-5">
          <p className="font-semibold">{t.publish.revoked}</p>
          {owner && <button type="button" className="btn btn-navy" disabled={busy} onClick={() => call("link", "POST")}>{t.publish.newLink}</button>}
        </div>
      )}
      {error && <p role="alert" className="error">{t.errors[error] ?? t.errors.unknown}</p>}
    </section>
  );
}
