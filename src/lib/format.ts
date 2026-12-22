import { HTML_LANG, type Lang } from "@/i18n";

const TZ = "Asia/Kuala_Lumpur";

export const normalisePlate = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");
/** WXY1234A -> WXY 1234 A */
export const showPlate = (v: string) => v.replace(/(\D)(\d)/g, "$1 $2").replace(/(\d)(\D)/g, "$1 $2");

/** Malaysian local numbers become international ones, because wa.me needs the country code. */
export function normalisePhone(v: string) {
  const intl = v.trim().startsWith("+");
  const d = v.replace(/\D/g, "").replace(/^00/, "");
  if (!intl && d.startsWith("0")) return "6" + d;
  if (!intl && /^1\d{8,9}$/.test(d)) return "60" + d;
  return d;
}
export const showPhone = (d: string) =>
  /^601\d{8,9}$/.test(d) ? `+60 ${d.slice(2, 4)}-${d.slice(4, -4)} ${d.slice(-4)}` : d && `+${d}`;

export const showDate = (at: number, lang: Lang) =>
  new Intl.DateTimeFormat(HTML_LANG[lang], { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(at);
export const showDateTime = (at: number, lang: Lang) =>
  new Intl.DateTimeFormat(HTML_LANG[lang], { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(at);
export const showDay = (ymd: string, lang: Lang) => (ymd ? showDate(Date.parse(`${ymd}T12:00:00+08:00`), lang) : "");
export const showNumber = (n: number) => new Intl.NumberFormat("en-MY").format(n);

/** YYYYMMDD in shop time */
export const dayStamp = (at: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(at).replace(/-/g, "");

export function startOfToday(now = Date.now()) {
  const s = dayStamp(now);
  return Date.parse(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}T00:00:00+08:00`);
}

/** Adds calendar months; 31 Jan + 1 month is the last day of February. */
export function addMonths(at: number, months: number) {
  const d = new Date(at);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}
