import Link from "next/link";
import { cookies } from "next/headers";
import { Stethoscope, Languages } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { config } from "@/lib/config";
import ThemeToggle from "@/components/ThemeToggle";
import MobileNav, { DesktopNav, BottomNav } from "@/components/MobileNav";
const L: Record<string, [string, string]> = { "/": ["Home", "হোম"], "/colleges": ["Colleges (Soon)", "কলেজ (শীঘ্রই)"], "/courses": ["Courses", "কোর্স"], "/repertory": ["Repertory", "রেপার্টরি"], "/notices": ["Notices", "নোটিশ"], "/practitioners": ["Practitioners", "চিকিৎসক"] };
async function setLang(fd: FormData) { "use server"; (await cookies()).set("lang", String(fd.get("l")), { path: "/", maxAge: 31536000 }); }
export async function Shell({ title, subtitle, children, wide }: { title?: string; subtitle?: string; children: React.ReactNode; wide?: boolean }) {
  const bn = (await cookies()).get("lang")?.value !== "en";
  let user: { id: string } | null = null;
  try { user = (await (await createClient()).auth.getUser()).data.user; } catch {}
  const items = [...Object.entries(L).map(([h, l]) => [h, bn ? l[1] : l[0]] as [string, string]), ...(user ? [["/chat", bn ? "মেসেজ" : "Messages"] as [string, string]] : [])];
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/70 dark:border-slate-800/80 dark:bg-slate-950/80 print:hidden">
        <div className="mx-auto flex h-[var(--header-h)] max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 font-bold text-slate-900 dark:text-white">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-teal-500 via-teal-700 to-blue-800 text-white shadow-md shadow-teal-900/25 ring-1 ring-white/20"><Stethoscope size={18} /></span>
            <span className="truncate text-[17px] tracking-tight">{config.appName}</span>
          </Link>
          <div className="flex flex-1 justify-center"><DesktopNav items={items} /></div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <form action={setLang}><input type="hidden" name="l" value={bn ? "en" : "bn"} /><button aria-label="Change language" className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white/70 px-2.5 text-xs font-bold text-slate-700 transition hover:border-teal-500 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200"><Languages size={14} className="hidden sm:block" />{bn ? "EN" : "বাং"}</button></form>
            <ThemeToggle />
            {user
              ? <><Link href="/dashboard" className="btn btn-sm !hidden sm:!inline-flex">{bn ? "ড্যাশবোর্ড" : "Dashboard"}</Link><form action="/auth/signout" method="post" className="hidden lg:block"><button className="btn-outline btn-sm">{bn ? "লগআউট" : "Logout"}</button></form></>
              : <><Link href="/login" className="btn-outline btn-sm !hidden sm:!inline-flex">{bn ? "লগইন" : "Login"}</Link><Link href="/register" className="btn btn-sm !hidden sm:!inline-flex">{bn ? "নিবন্ধন" : "Register"}</Link></>}
            <MobileNav items={items} user={!!user} bn={bn} />
          </div>
        </div>
      </header>
      <main className={`fade-up mx-auto w-full flex-1 px-4 pb-[calc(var(--bottom-nav-h)+2rem)] pt-6 sm:px-6 sm:pb-12 sm:pt-10 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
        {title && (
          <div className="mb-6 sm:mb-8">
            <h1 className="text-gradient text-[1.75rem] font-bold leading-tight sm:text-4xl">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">{subtitle}</p>}
            <div className="mt-4 h-1 w-14 rounded-full bg-gradient-to-r from-teal-500 to-blue-600" />
          </div>
        )}
        {children}
      </main>
      <BottomNav items={[
        { href: "/", label: bn ? "হোম" : "Home", icon: "home" },
        { href: "/courses", label: bn ? "কোর্স" : "Courses", icon: "courses" },
        { href: "/repertory", label: bn ? "রেপার্টরি" : "Repertory", icon: "repertory" },
        user ? { href: "/chat", label: bn ? "মেসেজ" : "Messages", icon: "chat" as const } : { href: "/notices", label: bn ? "নোটিশ" : "Notices", icon: "notices" as const },
        user ? { href: "/dashboard", label: bn ? "অ্যাকাউন্ট" : "Account", icon: "account" } : { href: "/login", label: bn ? "লগইন" : "Login", icon: "login" },
      ]} />
      <footer className="border-t border-slate-200/70 bg-white/50 pb-[calc(var(--bottom-nav-h)+1.25rem)] pt-8 text-sm text-slate-500 backdrop-blur dark:border-slate-800 dark:bg-slate-950/40 sm:pb-8 print:hidden">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 text-center sm:flex-row sm:justify-between sm:px-6 sm:text-left">
          <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300"><span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-teal-600 to-blue-800 text-white"><Stethoscope size={14} /></span>{config.appName}</div>
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            {[["/privacy", "Privacy"], ["/terms", "Terms"], ["/disclaimer", "Disclaimer"], ["/faq", "FAQ"], ["/contact", "Contact"]].map(([h, l]) => <Link key={h} href={h} className="hover:text-teal-700 dark:hover:text-teal-300">{l}</Link>)}
          </nav>
        </div>
        <p className="mx-auto mt-4 max-w-6xl px-4 text-center text-xs text-slate-400 sm:px-6 sm:text-left">© {new Date().getFullYear()} {config.appName}. Not a substitute for professional medical care.</p>
      </footer>
    </div>
  );
}
export const inp = "field";
