import "./globals.css";
import ThemeToggle from "@/components/ThemeToggle";
import { config } from "@/lib/config";
export const metadata = { title: config.appName, description: "Homeopathy healthcare and education platform" };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: "#0b6b5c" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={config.locale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" /><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Hind+Siliguri:wght@400;500;600&family=Inter:wght@400;500;600;700&family=Noto+Serif+Bengali:wght@500;600&display=swap" />
      <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('theme')==='dark'||(!localStorage.getItem('theme')&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}" }} />
      </head>
      <body>{children}<ThemeToggle /></body>
    </html>
  );
}
