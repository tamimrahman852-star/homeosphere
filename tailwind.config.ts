import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: { brand: { DEFAULT: "#0f766e", dark: "#115e59", soft: "#ccfbf1" }, accent: "#1d4ed8", gold: "#b7791f", ink: "#0f172a", line: "#e2e8f0" },
      boxShadow: { soft: "0 1px 2px rgb(15 42 38 / .04), 0 8px 24px -8px rgb(15 42 38 / .12)", lift: "0 2px 4px rgb(15 42 38 / .05), 0 18px 40px -12px rgb(15 42 38 / .22)" },
    },
  },
  plugins: [],
} satisfies Config;
