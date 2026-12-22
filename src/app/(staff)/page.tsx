import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { Plate, StatusTag } from "@/components/ui";
import { dict } from "@/i18n";
import { label, SYMPTOMS } from "@/lib/catalog";
import { showDateTime } from "@/lib/format";
import { staffLang } from "@/lib/http";
import { jobCounts, listJobs, STATUS_ORDER } from "@/lib/jobs";

const FILTERS = ["active", "today", ...STATUS_ORDER] as const;

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  const { show, q = "" } = await searchParams;
  const lang = await staffLang();
  const t = dict(lang);
  const filter = FILTERS.find((f) => f === show) ?? "active";
  const list = listJobs({ status: filter, q });
  const counts = jobCounts();
  const name = (f: (typeof FILTERS)[number]) => (f === "active" ? t.jobs.active : f === "today" ? t.jobs.today : t.status[f]);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1>{t.jobs.title}</h1>
        <Link href="/new" className="btn btn-primary hidden md:inline-flex"><Plus size={20} aria-hidden />{t.nav.newJob}</Link>
      </div>
      <form className="mt-5 flex gap-2" action="/" role="search">
        <input className="input" type="search" name="q" defaultValue={q} aria-label={t.jobs.searchHint} placeholder={t.jobs.searchHint} />
        <button className="btn btn-line px-4" aria-label={t.common.search}><Search size={20} aria-hidden /></button>
      </form>
      {!q && (
        <nav className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-wrap md:px-0" aria-label={t.jobs.title}>
          {FILTERS.map((f) => (
            <Link key={f} href={f === "active" ? "/" : `/?show=${f}`} aria-current={f === filter ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 font-semibold ${f === filter ? "bg-navy text-white" : "bg-wash text-muted hover:text-ink"}`}>
              {name(f)}<span className="num font-medium">{counts[f] ?? 0}</span>
            </Link>
          ))}
        </nav>
      )}
      {list.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-lg font-semibold">{q ? t.jobs.noMatch : t.jobs.empty}</p>
          {!q && filter === "active" && <p className="hint mt-1">{t.jobs.emptyHint}</p>}
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {list.map((j) => (
            <li key={j.id}>
              <Link href={j.status === "done" ? `/jobs/${j.id}/report` : `/jobs/${j.id}`}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-4 hover:bg-wash md:grid-cols-[9rem_1.2fr_1.4fr_auto_9rem] md:px-3">
                <span><Plate value={j.plate} className="text-xl" /></span>
                <span className="order-3 col-span-2 min-w-0 md:order-none md:col-span-1">
                  <span className="block truncate font-semibold">{j.make} {j.model}</span>
                  <span className="hint block truncate">{j.owner}</span>
                </span>
                <span className="hint order-4 col-span-2 min-w-0 truncate md:order-none md:col-span-1">
                  {j.symptoms.map((s) => label(SYMPTOMS, s, lang)).join(lang === "zh" ? "、" : ", ")}
                </span>
                <span className="justify-self-end md:justify-self-start">
                  {j.publishedAt && j.updatedAt > j.publishedAt ? <span className="tag tag-attention">{t.jobs.unpublished}</span> : <StatusTag status={j.status} t={t} />}
                </span>
                <span className="hint order-5 col-span-2 num md:order-none md:col-span-1 md:text-right">{showDateTime(j.createdAt, lang)}<span className="md:block"> {j.technician}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
