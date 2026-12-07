import Link from "next/link";
export function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <nav className="mb-4 flex flex-wrap gap-3 text-sm text-accent">
        {[["/", "Home"], ["/colleges", "Colleges"], ["/courses", "Courses"], ["/notices", "Notices"], ["/practitioners", "Practitioners"], ["/dashboard", "Dashboard"]].map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}
      </nav>
      <h1 className="mb-4 text-2xl font-semibold text-brand">{title}</h1>
      {children}
    </main>
  );
}
export const inp = "w-full rounded border p-2 text-slate-900";
