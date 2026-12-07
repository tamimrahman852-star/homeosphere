import Link from "next/link";
import { cookies } from "next/headers";
const L: Record<string, [string, string]> = { "/": ["Home", "হোম"], "/colleges": ["Colleges", "কলেজ"], "/courses": ["Courses", "কোর্স"], "/notices": ["Notices", "নোটিশ"], "/practitioners": ["Practitioners", "চিকিৎসক"], "/dashboard": ["Dashboard", "ড্যাশবোর্ড"] };
async function setLang(fd: FormData) { "use server"; (await cookies()).set("lang", String(fd.get("l")), { path: "/", maxAge: 31536000 }); }
export async function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  const bn = (await cookies()).get("lang")?.value !== "en";
  return (
    <main className="mx-auto max-w-3xl p-6">
      <nav className="mb-4 flex flex-wrap items-center gap-3 text-sm text-accent">
        {Object.entries(L).map(([h, l]) => <Link key={h} href={h}>{bn ? l[1] : l[0]}</Link>)}
        <form action={setLang} className="ml-auto"><input type="hidden" name="l" value={bn ? "en" : "bn"} /><button className="rounded border px-2 text-xs">{bn ? "English" : "বাংলা"}</button></form>
      </nav>
      <h1 className="mb-4 text-2xl font-semibold text-brand">{title}</h1>
      {children}
    </main>
  );
}
export const inp = "w-full rounded border p-2 text-slate-900";
