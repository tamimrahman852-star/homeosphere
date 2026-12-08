import Link from "next/link";
import { cookies } from "next/headers";
import { Stethoscope, Home, GraduationCap, Bell, UserRound, LogIn } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { config } from "@/lib/config";
const L: Record<string, [string, string]> = { "/": ["Home", "হোম"], "/colleges": ["Colleges", "কলেজ"], "/courses": ["Courses", "কোর্স"], "/notices": ["Notices", "নোটিশ"], "/practitioners": ["Practitioners", "চিকিৎসক"] };
async function setLang(fd: FormData) { "use server"; (await cookies()).set("lang", String(fd.get("l")), { path: "/", maxAge: 31536000 }); }
export async function Shell({ title, children, wide }: { title?: string; children: React.ReactNode; wide?: boolean }) {
  const bn = (await cookies()).get("lang")?.value !== "en";
  let user: { id: string } | null = null;
  try { user = (await (await createClient()).auth.getUser()).data.user; } catch {}
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-bold text-teal-800 dark:text-teal-300"><span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-teal-600 to-blue-700 text-white shadow"><Stethoscope size={18} /></span><span className="hidden sm:inline">{config.appName}</span></Link>
          <nav className="flex flex-1 gap-1 overflow-x-auto text-sm font-medium [scrollbar-width:none]">
            {Object.entries(L).map(([h, l]) => <Link key={h} href={h} className="whitespace-nowrap rounded-lg px-3 py-1.5 text-slate-600 transition hover:bg-teal-50 hover:text-teal-800 dark:text-slate-300 dark:hover:bg-slate-800">{bn ? l[1] : l[0]}</Link>)}
          </nav>
          <form action={setLang}><input type="hidden" name="l" value={bn ? "en" : "bn"} /><button className="btn-outline !px-3 !py-1 text-xs">{bn ? "EN" : "বাং"}</button></form>
          {user ? <><Link href="/dashboard" className="btn !hidden !py-1.5 sm:!inline-flex">{bn ? "ড্যাশবোর্ড" : "Dashboard"}</Link><form action="/auth/signout" method="post" className="hidden sm:block"><button className="btn-outline !py-1.5">{bn ? "লগআউট" : "Logout"}</button></form></> : <><Link href="/login" className="btn-outline !hidden !py-1.5 sm:!inline-flex">{bn ? "লগইন" : "Login"}</Link><Link href="/register" className="btn !hidden !py-1.5 sm:!inline-flex">{bn ? "নিবন্ধন" : "Register"}</Link></>}
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 px-4 py-8 pb-24 sm:pb-8 ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
        {title && <h1 className="mb-6 bg-gradient-to-r from-teal-800 to-blue-700 bg-clip-text text-3xl font-bold tracking-tight text-transparent dark:from-teal-300 dark:to-blue-300">{title}</h1>}
        {children}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden dark:border-slate-800 dark:bg-slate-950/95">
        {[["/", Home, bn ? "হোম" : "Home"], ["/courses", GraduationCap, bn ? "কোর্স" : "Courses"], ["/notices", Bell, bn ? "নোটিশ" : "Notices"], user ? ["/dashboard", UserRound, bn ? "ড্যাশবোর্ড" : "Account"] : ["/login", LogIn, bn ? "লগইন" : "Login"]].map(([h, I, l]: any) => <Link key={h} href={h} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-slate-600 dark:text-slate-300"><I size={20} />{l}</Link>)}
      </nav>
      <footer className="border-t border-slate-200/70 py-6 text-center text-xs text-slate-500 dark:border-slate-800">
        <div className="mb-2 flex justify-center gap-4"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/disclaimer">Disclaimer</Link><Link href="/faq">FAQ</Link><Link href="/contact">Contact</Link></div>
        © {new Date().getFullYear()} {config.appName}. Not a substitute for professional medical care.
      </footer>
    </div>
  );
}
export const inp = "field";
