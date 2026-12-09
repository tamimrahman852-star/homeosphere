import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export type Tile = { href: string; label: string; desc: string; icon: LucideIcon; badge?: number };
export const Stat = ({ href, label, value, icon: I, tone = "default", hint }: { href: string; label: string; value: number | string; icon: LucideIcon; tone?: "default" | "warn" | "danger" | "good"; hint?: string }) => {
  const n = Number(value) || 0;
  const t = tone === "danger" && n > 0 ? "text-red-600" : tone === "warn" && n > 0 ? "text-amber-600" : tone === "good" && n > 0 ? "text-emerald-600" : "text-slate-900 dark:text-white";
  const ring = (tone === "danger" || tone === "warn") && n > 0 ? "ring-2 ring-offset-0 " + (tone === "danger" ? "ring-red-200 dark:ring-red-900" : "ring-amber-200 dark:ring-amber-900") : "";
  return (
    <Link href={href} className={`card card-hover flex items-center gap-3 !p-3.5 ${ring}`}>
      <span className="icon-chip shrink-0"><I size={20} /></span>
      <span className="min-w-0"><span className={`block text-2xl font-bold leading-none ${t}`}>{value}</span><span className="muted mt-1 block truncate text-xs">{label}</span>{hint && <span className="block truncate text-[11px] text-slate-400">{hint}</span>}</span>
    </Link>);
};
export const Tiles = ({ title, items }: { title?: string; items: Tile[] }) => (
  <section>{title && <h2 className="section-title">{title}</h2>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{items.map((t) => (
      <Link key={t.href + t.label} href={t.href} className="tile relative !gap-1.5 !p-3.5 sm:!p-5">
        {!!t.badge && <span className="absolute right-3 top-3 grid min-h-[20px] min-w-[20px] place-items-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{t.badge}</span>}
        <span className="icon-chip mb-1"><t.icon size={20} /></span><b className="text-[15px] leading-snug">{t.label}</b><span className="text-xs leading-snug text-slate-500 dark:text-slate-400">{t.desc}</span></Link>))}</div></section>);
export const Block = ({ title, href, children, empty }: { title: string; href?: string; children?: React.ReactNode; empty?: string }) => (
  <section><div className="mb-2 flex items-center justify-between"><h2 className="section-title !mb-0">{title}</h2>{href && <Link href={href} className="link text-xs">View all →</Link>}</div>
    <div className="space-y-2">{children}{!children || (Array.isArray(children) && !children.length) ? <p className="empty">{empty ?? "Nothing here yet."}</p> : null}</div></section>);
export const Row = ({ href, title, meta, badge, danger }: { href: string; title: React.ReactNode; meta?: React.ReactNode; badge?: React.ReactNode; danger?: boolean }) => (
  <Link href={href} className={`card card-hover flex flex-wrap items-center justify-between gap-2 !p-3 text-sm ${danger ? "border-l-4 !border-l-red-600" : ""}`}><span className="min-w-0"><b className="block truncate">{title}</b>{meta && <span className="muted block truncate text-xs">{meta}</span>}</span>{badge && <span className="badge">{badge}</span>}</Link>);
export const Notice = ({ tone, children }: { tone: "info" | "warn" | "bad"; children: React.ReactNode }) => (
  <div className={`rounded-xl border p-3 text-sm ${tone === "bad" ? "border-red-300 bg-red-50 text-red-900 dark:bg-red-950/30 dark:text-red-100" : tone === "warn" ? "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-100" : "border-teal-200 bg-teal-50 text-teal-900 dark:bg-teal-900/20 dark:text-teal-100"}`}>{children}</div>);
