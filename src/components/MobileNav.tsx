"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
export default function MobileNav({ items, cta }: { items: [string, string][]; cta: [string, string] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  return (
    <div className="md:hidden">
      <button aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)} className="btn btn-ghost btn-sm !px-3">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
      </button>
      {open && (
        <div className="fixed inset-x-0 top-[3.75rem] bottom-0 z-40 overflow-y-auto bg-[rgb(var(--bg))] p-5 fade-up">
          <nav className="grid gap-1">
            {items.map(([h, l]) => <Link key={h} href={h} className="rounded-xl px-4 py-3 text-lg font-medium hover:bg-brand-soft hover:text-brand">{l}</Link>)}
          </nav>
          <Link href={cta[0]} className="btn btn-primary btn-block mt-5">{cta[1]}</Link>
        </div>
      )}
    </div>
  );
}
