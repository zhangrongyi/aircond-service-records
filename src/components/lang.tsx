"use client";
import { createContext, useContext } from "react";
import { dict, LANG_SHORT, LANGS, type Lang } from "@/i18n";

const Ctx = createContext<Lang>("en");
export const LangProvider = ({ lang, children }: { lang: Lang; children: React.ReactNode }) => <Ctx value={lang}>{children}</Ctx>;
export const useLang = () => useContext(Ctx);
export const useT = () => dict(useContext(Ctx));

export function LangSwitch() {
  const lang = useLang();
  return (
    <div role="group" aria-label="Language" className="inline-flex rounded-xl bg-wash p-1">
      {LANGS.map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={l === lang}
          className={`min-h-10 min-w-11 whitespace-nowrap rounded-lg px-2.5 text-[0.9375rem] font-semibold ${l === lang ? "bg-white text-ink shadow-sm" : "text-muted"}`}
          onClick={() => { document.cookie = `ka_lang=${l};path=/;max-age=31536000;samesite=lax`; location.reload(); }}>
          {LANG_SHORT[l]}
        </button>
      ))}
    </div>
  );
}
