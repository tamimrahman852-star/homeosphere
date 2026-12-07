import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "rgb(var(--brand) / <alpha-value>)", dark: "rgb(var(--brand-dark) / <alpha-value>)", soft: "rgb(var(--brand-soft) / <alpha-value>)" },
        accent: "rgb(var(--accent) / <alpha-value>)",
        gold: "rgb(var(--gold) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
      },
      fontFamily: {
        display: ["Fraunces", "Noto Serif Bengali", "Georgia", "serif"],
        sans: ["Inter", "Hind Siliguri", "system-ui", "sans-serif"],
      },
      boxShadow: { soft: "0 1px 2px rgb(15 42 38 / .04), 0 8px 24px -8px rgb(15 42 38 / .12)", lift: "0 2px 4px rgb(15 42 38 / .05), 0 18px 40px -12px rgb(15 42 38 / .22)" },
    },
  },
  plugins: [],
} satisfies Config;
