import Link from "next/link";
import { cookies } from "next/headers";
import { config } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import MobileNav from "@/components/MobileNav";
const L: Record<string, [string, string]> = { "/": ["Home", "হোম"], "/colleges": ["Colleges", "কলেজ"], "/courses": ["Courses", "কোর্স"], "/notices": ["Notices", "নোটিশ"], "/practitioners": ["Practitioners", "চিকিৎসক"] };
async function setLang(fd: FormData) { "use server"; (await cookies()).set("lang", String(fd.get("l")), { path: "/", maxAge: 31536000 }); }
const Logo = () => (
  <span className="flex items-center gap-2.5">
    <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-dark text-white shadow-soft">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3c3.5 4 6 6.8 6 10a6 6 0 0 1-12 0c0-3.2 2.5-6 6-10z" /><path d="M12 21v-8m0 3 3-3" /></svg>
    </span>
    <span className="font-display text-xl font-semibold tracking-tight">{config.appName}</span>
  </span>
);
export async function Frame({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const bn = (await cookies()).get("lang")?.value !== "en";
  let user = null;
  try { user = (await (await createClient()).auth.getUser()).data.user; } catch {}
  const items: [string, string][] = [...Object.entries(L).map(([h, l]) => [h, bn ? l[1] : l[0]] as [string, string]), ...(user ? [["/dashboard", bn ? "ড্যাশবোর্ড" : "Dashboard"] as [string, string]] : [])];
  const cta: [string, string] = user ? ["/dashboard", bn ? "আমার ড্যাশবোর্ড" : "My dashboard"] : ["/login", bn ? "লগইন" : "Login"];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-50 border-b border-line bg-[rgb(var(--bg)/.8)] backdrop-blur-xl">
        <div className="container-x flex h-[3.75rem] items-center gap-3">
          <Link href="/" aria-label={config.appName}><Logo /></Link>
          <nav className="ml-6 hidden items-center gap-1 md:flex">{items.map(([h, l]) => <Link key={h} href={h} className="nav-link">{l}</Link>)}</nav>
          <div className="ml-auto flex items-center gap-2">
            <form action={setLang}><input type="hidden" name="l" value={bn ? "en" : "bn"} /><button className="btn btn-ghost btn-sm">{bn ? "EN" : "বাংলা"}</button></form>
            <Link href={cta[0]} className="btn btn-primary btn-sm hidden md:inline-flex">{cta[1]}</Link>
            <MobileNav items={items} cta={cta} />
          </div>
        </div>
      </header>
      <main className={`container-x w-full flex-1 py-8 sm:py-12 ${wide ? "" : "max-w-3xl"}`}>{children}</main>
      <footer className="no-print mt-10 border-t border-line bg-surface">
        <div className="container-x grid gap-8 py-10 sm:grid-cols-3">
          <div><Logo /><p className="muted mt-3 max-w-xs text-sm">{bn ? "হোমিওপ্যাথি স্বাস্থ্যসেবা ও শিক্ষার একটি আধুনিক প্ল্যাটফর্ম।" : "A modern platform for homeopathy healthcare and education."}</p></div>
          <div className="text-sm"><p className="eyebrow mb-3">{bn ? "এক্সপ্লোর" : "Explore"}</p><div className="grid gap-2"><Link href="/colleges">{items[1][1]}</Link><Link href="/courses">{items[2][1]}</Link><Link href="/faq">FAQ</Link><Link href="/contact">{bn ? "যোগাযোগ" : "Contact"}</Link></div></div>
          <div className="text-sm"><p className="eyebrow mb-3">{bn ? "আইনি" : "Legal"}</p><div className="grid gap-2"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/disclaimer">Disclaimer</Link></div></div>
        </div>
        <div className="border-t border-line py-4 text-center text-xs muted">© {new Date().getFullYear()} {config.appName}. {bn ? "এই প্ল্যাটফর্ম রোগ নির্ণয় বা প্রেসক্রিপশন দেয় না।" : "This platform does not diagnose or prescribe."}</div>
      </footer>
    </div>
  );
}
export async function Shell({ title, children, wide = false }: { title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <Frame wide={wide}>
      <div className="fade-up">
        <h1 className="mb-6">{title}</h1>
        {children}
      </div>
    </Frame>
  );
}
export const inp = "";
