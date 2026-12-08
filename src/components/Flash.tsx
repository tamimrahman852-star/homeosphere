"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
type F = { type: "success" | "error" | "info"; message: string };
function take(): F | null {
  const m = document.cookie.split("; ").find((c) => c.startsWith("flash="));
  if (!m) return null;
  document.cookie = "flash=; Max-Age=0; path=/";
  try { return JSON.parse(decodeURIComponent(m.slice(6))); } catch { return null; }
}
export default function Flash() {
  const [f, setF] = useState<F | null>(null);
  useEffect(() => {
    const check = () => { const x = take(); if (x) setF(x); };
    check();
    const id = setInterval(check, 300);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { if (!f) return; const t = setTimeout(() => setF(null), f.type === "error" ? 8000 : 4500); return () => clearTimeout(t); }, [f]);
  if (!f) return null;
  const style = f.type === "success" ? "border-green-300 bg-green-50 text-green-900" : f.type === "error" ? "border-red-300 bg-red-50 text-red-900" : "border-blue-300 bg-blue-50 text-blue-900";
  const Icon = f.type === "success" ? CheckCircle2 : f.type === "error" ? AlertTriangle : Info;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(var(--header-h)+0.75rem)] z-50 flex justify-center px-4">
      <div className={`fade-up pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border p-3.5 text-sm shadow-2xl backdrop-blur ${style}`}>
        <Icon size={20} className="mt-0.5 shrink-0" /><p className="flex-1">{f.message}</p>
        <button aria-label="Dismiss" className="-m-1 rounded-lg p-1 opacity-60 hover:opacity-100" onClick={() => setF(null)}><X size={16} /></button>
      </div>
    </div>
  );
}
