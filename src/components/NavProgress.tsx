"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
export default function NavProgress() {
  const path = usePathname();
  const [busy, setBusy] = useState(false);
  useEffect(() => { setBusy(false); }, [path]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || a.target === "_blank") return;
      const u = new URL(a.href, location.href);
      if (u.origin === location.origin && (u.pathname !== location.pathname || u.search !== location.search)) { setBusy(true); setTimeout(() => setBusy(false), 10000); }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  if (!busy) return null;
  return <div className="fixed inset-x-0 top-0 z-[60] h-1 overflow-hidden bg-teal-100"><div className="h-full w-1/3 animate-[nav_1s_ease-in-out_infinite] rounded bg-gradient-to-r from-teal-600 to-blue-600" /></div>;
}
