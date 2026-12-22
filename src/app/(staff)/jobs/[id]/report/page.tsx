import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { LangProvider } from "@/components/lang";
import { PublishPanel } from "@/components/publish-panel";
import { ReportView } from "@/components/report-view";
import { dict, HTML_LANG } from "@/i18n";
import { showPlate } from "@/lib/format";
import { publicBase, requireUser, staffLang } from "@/lib/http";
import { getJob, publishIssues } from "@/lib/jobs";
import { buildSnapshot } from "@/lib/report";

export default async function JobReportPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  let d;
  try { d = getJob(id); } catch { notFound(); }
  const lang = await staffLang();
  const t = dict(lang);
  const s = buildSnapshot(id);
  const { url: base, lanOnly } = await publicBase();
  const url = d.link?.active ? `${base}/r/${d.link.token}` : "";
  const message = dict(d.owner.lang).publish.message(d.owner.name, showPlate(d.vehicle.plate), url, s.shop.name);
  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1>{d.report && !d.changed ? t.publish.published : t.publish.preview}</h1>
          <div className="flex gap-2"><Link className="btn btn-quiet" href={`/vehicles/${d.vehicle.id}`}>{t.job.history}</Link><Link className="btn btn-line" href={`/jobs/${id}`}>{t.publish.backToJob}</Link></div>
        </div>
        <PublishPanel jobId={id} issues={publishIssues(d)} version={d.report?.version ?? 0} changed={d.changed} url={url} lanOnly={lanOnly}
          linkOff={!!d.report && !d.link?.active} phone={d.owner.phone} message={message} owner={user.role === "owner"}
          qr={url ? await QRCode.toString(url, { type: "svg", margin: 1 }) : ""} />
      </div>
      <div className="mt-8 rounded-2xl border border-line p-4 sm:p-8 print:m-0 print:border-0 print:p-0" lang={HTML_LANG[d.owner.lang]}>
        <LangProvider lang={d.owner.lang}><ReportView s={s} version={d.report?.version ?? 1} publishedAt={d.report?.publishedAt ?? null} photoBase="/api/photos" /></LangProvider>
      </div>
    </div>
  );
}
