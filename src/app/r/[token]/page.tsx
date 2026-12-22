import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { LangProvider } from "@/components/lang";
import { ReportActions } from "@/components/report-actions";
import { ReportView } from "@/components/report-view";
import { dict, HTML_LANG, isLang, LANG_SHORT, LANGS } from "@/i18n";
import { publicBase } from "@/lib/http";
import { reportByToken } from "@/lib/report";
import { getShop } from "@/lib/settings";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = reportByToken((await params).token);
  const shop = getShop().name;
  return { title: r ? `${r.snapshot.number} | ${shop}` : shop };
}

export default async function ReportPage({ params, searchParams }: Props) {
  const { token } = await params;
  const report = reportByToken(token);
  if (!report) notFound();
  const s = report.snapshot;
  const asked = (await searchParams).lang;
  const lang = isLang(asked) ? asked : s.ownerLang;
  const t = dict(lang);
  const qr = await QRCode.toString(`${(await publicBase()).url}/r/${token}`, { type: "svg", margin: 0 });
  return (
    <LangProvider lang={lang}>
      <div lang={HTML_LANG[lang]}>
        <nav className="no-print border-b border-line" aria-label={t.report.language}>
          <div className="mx-auto flex max-w-4xl justify-end gap-1 px-4 py-2">
            {LANGS.map((l) => <a key={l} href={`?lang=${l}`} lang={HTML_LANG[l]} aria-current={l === lang ? "true" : undefined}
              className={`flex min-h-11 min-w-12 items-center justify-center rounded-lg px-3 font-semibold ${l === lang ? "bg-tint text-brand" : "text-muted hover:text-ink"}`}>{LANG_SHORT[l]}</a>)}
          </div>
        </nav>
        <main className="mx-auto max-w-4xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 print:max-w-none print:p-0">
          <ReportView s={s} version={report.version} publishedAt={report.publishedAt} photoBase={`/api/r/${token}/photos`} qr={qr} />
        </main>
        {/* The shop's current number, not the one frozen in an old report. */}
        <ReportActions whatsapp={getShop().whatsapp} text={`${s.number} (${s.vehicle.plate}): `} />
      </div>
    </LangProvider>
  );
}
