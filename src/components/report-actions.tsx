"use client";
import { MessageCircle, Printer } from "lucide-react";
import { useT } from "./lang";

export function ReportActions({ whatsapp, text }: { whatsapp: string; text: string }) {
  const t = useT();
  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-4xl justify-end gap-2 px-4 py-3 max-[359px]:[&_svg]:hidden">
        <button type="button" className="btn btn-line flex-1 whitespace-nowrap px-3 sm:px-5 sm:flex-none" onClick={() => window.print()}><Printer size={20} aria-hidden />{t.report.print}</button>
        {whatsapp && <a className="btn btn-wa flex-1 whitespace-nowrap px-3 sm:px-5 sm:flex-none" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle size={20} aria-hidden />{t.report.contact}</a>}
      </div>
    </div>
  );
}
