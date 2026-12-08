import "./globals.css";
import type { Viewport } from "next";
import Flash from "@/components/Flash";
import NavProgress from "@/components/NavProgress";
import { config } from "@/lib/config";
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#020617" }] };
export const metadata = { title: config.appName, description: "Homeopathy healthcare and education platform" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={config.locale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" />
      <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('theme')==='dark'||(!localStorage.getItem('theme')&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}" }} />
      </head>
      <body className="min-h-[100dvh] text-slate-900 dark:text-slate-100"><NavProgress /><Flash />{children}</body>
    </html>
  );
}
