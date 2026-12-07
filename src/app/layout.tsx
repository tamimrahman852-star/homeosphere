import "./globals.css";
import ThemeToggle from "@/components/ThemeToggle";
import { config } from "@/lib/config";
export const metadata = { title: config.appName, description: "Homeopathy healthcare and education platform" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={config.locale} suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600&family=Inter:wght@400;600&display=swap" />
      <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('theme')==='dark'||(!localStorage.getItem('theme')&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}" }} />
      </head>
      <body className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">{children}<ThemeToggle /></body>
    </html>
  );
}
