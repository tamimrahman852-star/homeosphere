import "./globals.css";
import { config } from "@/lib/config";
export const metadata = { title: config.appName, description: "Homeopathy healthcare and education platform" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={config.locale}>
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600&family=Inter:wght@400;600&display=swap" />
      </head>
      <body className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">{children}</body>
    </html>
  );
}
