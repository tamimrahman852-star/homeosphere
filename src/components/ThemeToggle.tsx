"use client";
import { Moon, Sun } from "lucide-react";
export default function ThemeToggle({ className = "icon-btn" }: { className?: string }) {
  return (
    <button aria-label="Toggle theme" className={className} onClick={() => { const d = document.documentElement.classList.toggle("dark"); try { localStorage.setItem("theme", d ? "dark" : "light"); } catch {} }}>
      <Moon size={19} className="dark:hidden" /><Sun size={19} className="hidden dark:block" />
    </button>
  );
}
