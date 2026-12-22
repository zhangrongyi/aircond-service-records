import { Search } from "lucide-react";
import Link from "next/link";
import { Plate } from "@/components/ui";
import { dict } from "@/i18n";
import { showDate, showPhone } from "@/lib/format";
import { staffLang } from "@/lib/http";
import { listVehicles } from "@/lib/vehicles";

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const lang = await staffLang();
  const t = dict(lang);
  const list = listVehicles(q);
  return (
    <>
      <h1>{t.vehicle.list}</h1>
      <form className="mt-5 flex gap-2" role="search">
        <input className="input" type="search" name="q" defaultValue={q} aria-label={t.vehicle.searchHint} placeholder={t.vehicle.searchHint} />
        <button className="btn btn-line px-4" aria-label={t.common.search}><Search size={20} aria-hidden /></button>
      </form>
      {list.length === 0 ? <p className="py-16 text-center text-lg font-semibold">{t.vehicle.empty}</p> : (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {list.map((v) => (
            <li key={v.id}>
              <Link href={`/vehicles/${v.id}`} className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 py-4 hover:bg-wash md:grid-cols-[9rem_1.2fr_1.4fr_11rem] md:px-3">
                <span><Plate value={v.plate} className="text-xl" /></span>
                <span className="min-w-0 truncate font-semibold">{v.make} {v.model} {v.year}</span>
                <span className="num col-span-2 min-w-0 truncate md:col-span-1">{v.owner} <span className="hint">{showPhone(v.phone)}</span></span>
                <span className="hint num col-span-2 md:col-span-1 md:text-right">{v.lastAt && showDate(v.lastAt, lang)} · {t.vehicle.visitCount(v.visits)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
