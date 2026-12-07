"use client";
export default function ThemeToggle() {
  return (
    <button aria-label="Toggle theme" title="Light / Dark" className="no-print fixed bottom-4 right-4 z-50 grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-ink shadow-lift transition hover:scale-105"
      onClick={() => { const d = document.documentElement.classList.toggle("dark"); try { localStorage.setItem("theme", d ? "dark" : "light"); } catch {} }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 3v18" fill="currentColor" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" /></svg>
    </button>
  );
}
