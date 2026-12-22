import { en, type Dict } from "./en";
import { ms } from "./ms";
import { zh } from "./zh";

export const LANGS = ["en", "ms", "zh"] as const;
export type Lang = (typeof LANGS)[number];
export type { Dict };
const dicts: Record<Lang, Dict> = { en, ms, zh };
export const dict = (lang: Lang) => dicts[lang];
export const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);
export const LANG_SHORT: Record<Lang, string> = { en: "EN", ms: "BM", zh: "中文" };
export const HTML_LANG: Record<Lang, string> = { en: "en-MY", ms: "ms-MY", zh: "zh-Hans" };
