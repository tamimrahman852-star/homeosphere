"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X, ChevronRight, LogIn, LogOut, UserPlus, LayoutDashboard, Home, GraduationCap, Bell, UserRound, BookOpenText, MessageCircle } from "lucide-react";

type Item = [href: string, label: string];
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

/** Desktop inline nav with an active pill. */
export function DesktopNav({ items }: { items: Item[] }) {
  const path = usePathname() ?? "/";
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 text-sm font-medium md:flex">
      {items.map(([h, l]) => (
        <Link key={h} href={h} aria-current={isActive(path, h) ? "page" : undefined}
          className={`whitespace-nowrap rounded-lg px-3 py-1.5 transition ${isActive(path, h) ? "bg-teal-50 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"}`}>{l}</Link>
      ))}
    </nav>
  );
}

/** Hamburger + slide-down sheet for phones/tablets. */
export default function MobileNav({ items, user, bn }: { items: Item[]; user: boolean; bn: boolean }) {
  const [open, setOpen] = useState(false);
  const path = usePathname() ?? "/";
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div className="md:hidden">
      <button aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)} className="icon-btn">
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 top-[var(--header-h)] z-40 bg-slate-950/30 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="fade-up fixed inset-x-0 top-[var(--header-h)] z-50 max-h-[calc(100dvh-var(--header-h))] overflow-y-auto rounded-b-3xl border-b border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-950">
            <nav aria-label="Mobile" className="grid gap-1">
              {items.map(([h, l]) => (
                <Link key={h} href={h} aria-current={isActive(path, h) ? "page" : undefined}
                  className={`flex items-center justify-between rounded-xl px-4 py-3.5 text-base font-semibold transition ${isActive(path, h) ? "bg-teal-50 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200" : "text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-slate-800"}`}>
                  {l}<ChevronRight size={18} className="opacity-40" />
                </Link>
              ))}
            </nav>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              {user ? (
                <>
                  <Link href="/dashboard" className="btn"><LayoutDashboard size={18} />{bn ? "ড্যাশবোর্ড" : "Dashboard"}</Link>
                  <form action="/auth/signout" method="post"><button className="btn-outline w-full"><LogOut size={18} />{bn ? "লগআউট" : "Logout"}</button></form>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn-outline"><LogIn size={18} />{bn ? "লগইন" : "Login"}</Link>
                  <Link href="/register" className="btn"><UserPlus size={18} />{bn ? "নিবন্ধন" : "Register"}</Link>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** App-style bottom tab bar for phones. */
export function BottomNav({ items }: { items: { href: string; label: string; icon: "home" | "courses" | "repertory" | "notices" | "chat" | "account" | "login" }[] }) {
  const path = usePathname() ?? "/";
  return (
    <nav aria-label="Bottom navigation" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/90 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90 sm:hidden">
      <div className="grid h-[var(--bottom-nav-h)]" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((it) => {
          const on = isActive(path, it.href);
          return (
            <Link key={it.href} href={it.href} aria-current={on ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition active:scale-95 ${on ? "text-teal-700 dark:text-teal-300" : "text-slate-500 dark:text-slate-400"}`}>
              {on && <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-gradient-to-r from-teal-500 to-blue-600" />}
              <span className={`grid h-8 w-12 place-items-center rounded-full transition ${on ? "bg-teal-50 dark:bg-teal-900/40" : ""}`}><Icon name={it.icon} /></span>
              <span className="max-w-full truncate px-1">{it.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function Icon({ name }: { name: string }) {
  const p = { size: 20, strokeWidth: 2 };
  if (name === "home") return <Home {...p} />;
  if (name === "courses") return <GraduationCap {...p} />;
  if (name === "repertory") return <BookOpenText {...p} />;
  if (name === "notices") return <Bell {...p} />;
  if (name === "chat") return <MessageCircle {...p} />;
  if (name === "login") return <LogIn {...p} />;
  return <UserRound {...p} />;
}
