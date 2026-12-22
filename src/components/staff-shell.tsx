"use client";
import { CarFront, ClipboardList, LogOut, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import { LangSwitch, useT } from "./lang";

export function StaffShell({ name, shop, owner, children }: { name: string; shop: string; owner: boolean; children: React.ReactNode }) {
  const t = useT();
  const path = usePathname();
  const inJob = path.startsWith("/jobs/"); // the job screens have their own bottom bar
  const items = [
    { href: "/", label: t.nav.jobs, Icon: ClipboardList, on: path === "/" || inJob },
    { href: "/new", label: t.nav.newJob, Icon: Plus, on: path === "/new", mobileOnly: true },
    { href: "/vehicles", label: t.nav.vehicles, Icon: CarFront, on: path.startsWith("/vehicles") },
    ...(owner ? [{ href: "/settings", label: t.nav.settings, Icon: Settings, on: path === "/settings" }] : []),
  ];
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="no-print border-b border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 md:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Link href="/" className="shrink-0"><img src="/brand/logo.webp" alt={shop} width={112} height={39} className="h-auto w-28 max-[359px]:w-20" /></Link>
          <nav className="ml-6 hidden gap-1 md:flex">
            {items.filter((i) => !("mobileOnly" in i)).map(({ href, label, on }) => (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`rounded-lg px-3.5 py-2.5 font-semibold ${on ? "bg-tint text-brand" : "text-muted hover:text-ink"}`}>{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 md:gap-3">
            <LangSwitch />
            <span className="hidden max-w-40 truncate font-medium lg:block">{name}</span>
            <button type="button" className="icon-btn" aria-label={t.nav.signOut} title={t.nav.signOut}
              onClick={async () => { await api("/api/logout", "POST").catch(() => {}); location.assign("/login"); }}><LogOut size={20} aria-hidden /></button>
          </div>
        </div>
      </header>
      <main className={`mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-6 md:py-9 ${inJob ? "" : "pb-28 md:pb-9"}`}>{children}</main>
      {!inJob && (
        <nav className="no-print fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
          {items.map(({ href, label, Icon, on }) => (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm font-semibold ${on ? "text-brand" : "text-muted"}`}>
              <Icon size={22} aria-hidden />{label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
