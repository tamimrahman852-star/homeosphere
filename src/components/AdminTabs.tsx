import Link from "next/link";
import { BookOpen, ClipboardCheck, PlusCircle, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export type AdminTab = "courses" | "new" | "applications" | "payments";
/** Section navigation shared by course management, applications and payments. Badges are live counts. */
export default async function AdminTabs({ active }: { active: AdminTab }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("dashboard_stats");
  const admin = (data as any)?.admin, fin = (data as any)?.finance;
  const tabs: { key: AdminTab; href: string; label: string; icon: typeof BookOpen; badge?: number; admin?: boolean }[] = [
    { key: "courses", href: "/admin/courses", label: "Courses", icon: BookOpen, admin: true },
    { key: "new", href: "/admin/courses/new", label: "Create course", icon: PlusCircle, admin: true },
    { key: "applications", href: "/admin/admissions", label: "Applications", icon: ClipboardCheck, badge: admin?.admissions, admin: true },
    { key: "payments", href: "/admin/payments", label: "Payments", icon: Wallet, badge: admin?.payments ?? fin?.payments },
  ];
  return (
    <nav className="-mx-1 mb-5 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Admin sections">
      {tabs.filter((t) => !t.admin || admin).map((t) => (
        <Link key={t.key} href={t.href} aria-current={t.key === active ? "page" : undefined}
          className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${t.key === active ? "bg-teal-600 text-white shadow-md shadow-teal-900/20" : "border border-slate-200 bg-white text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"}`}>
          <t.icon size={16} />{t.label}
          {!!t.badge && <span className={`grid min-h-[20px] min-w-[20px] place-items-center rounded-full px-1.5 text-[11px] font-bold ${t.key === active ? "bg-white text-teal-700" : "bg-red-600 text-white"}`}>{t.badge}</span>}
        </Link>))}
    </nav>);
}
