import { SettingsForms } from "@/components/settings-forms";
import { dict } from "@/i18n";
import { recentAudit } from "@/lib/audit";
import { showDateTime } from "@/lib/format";
import { requireUser, staffLang } from "@/lib/http";
import { getShop } from "@/lib/settings";
import { listUsers } from "@/lib/users";

export default async function SettingsPage() {
  const user = await requireUser("owner");
  const lang = await staffLang();
  const t = dict(lang);
  return (
    <div className="mx-auto max-w-3xl">
      <h1>{t.settings.title}</h1>
      <SettingsForms me={user.id} users={listUsers()} shop={getShop()} />
      <section className="section">
        <h2>{t.settings.log}</h2>
        <ul className="mt-3 divide-y divide-line">
          {recentAudit().map((a) => (
            <li key={a.id} className="grid grid-cols-[1fr_auto] gap-x-4 py-3 sm:grid-cols-[9rem_1fr_auto]"><span className="font-semibold">{a.name}</span><span className="order-3 col-span-2 sm:order-none sm:col-span-1">{t.audit[a.action] ?? a.action} {a.target}</span><span className="hint num">{showDateTime(a.at, lang)}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
