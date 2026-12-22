import { dict, HTML_LANG, LANGS } from "@/i18n";
import { showPhone } from "@/lib/format";
import { getShop } from "@/lib/settings";

export default function ReportMissing() {
  const shop = getShop();
  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.webp" alt={shop.name} width={132} height={47} className="h-auto w-33" />
      {LANGS.map((l) => (
        <section key={l} lang={HTML_LANG[l]} className="mt-9"><h1 className="text-2xl!">{dict(l).report.unavailable}</h1><p className="mt-2">{dict(l).report.unavailableHint}</p></section>
      ))}
      {shop.whatsapp && <a className="btn btn-wa mt-9" href={`https://wa.me/${shop.whatsapp}`}>WhatsApp {showPhone(shop.whatsapp)}</a>}
    </main>
  );
}
