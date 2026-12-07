"use client";
export default function ThemeToggle() {
  return <button aria-label="Toggle theme" className="fixed bottom-3 right-3 rounded-full border bg-white px-3 py-2 text-sm text-slate-900 shadow" onClick={() => { const d = document.documentElement.classList.toggle("dark"); try { localStorage.setItem("theme", d ? "dark" : "light"); } catch {} }}>◐</button>;
}
