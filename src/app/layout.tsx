import type { Metadata, Viewport } from "next";
import "./globals.css";
import { HTML_LANG } from "@/i18n";
import { staffLang } from "@/lib/http";
import { LangProvider } from "@/components/lang";

export const metadata: Metadata = { title: "Service records", robots: { index: false, follow: false }, icons: { icon: "/brand/icon.png" } };
export const viewport: Viewport = { themeColor: "#041a30", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await staffLang();
  return (
    <html lang={HTML_LANG[lang]}>
      <body><LangProvider lang={lang}>{children}</LangProvider></body>
    </html>
  );
}
