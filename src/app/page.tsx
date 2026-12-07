import Link from "next/link";
import { config } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export default async function Home() {
  const s = await createClient();
  const { data } = await s.from("website_settings").select("key,value");
  const g = (k: string, d = "") => data?.find((x) => x.key === k)?.value || d;
  const { data: notices } = await s.from("notices").select("id,title").eq("is_published", true).order("created_at", { ascending: false }).limit(3);
  return (
    <Shell title={g("hero_title", config.appName)}>
      <p>{g("hero_subtitle")}</p>
      <div className="mt-4 flex flex-wrap gap-3"><Link className="rounded bg-brand px-4 py-2 text-white" href="/login">Login</Link><Link className="rounded border px-4 py-2" href="/register">Register</Link><Link className="rounded border px-4 py-2" href="/faq">FAQ</Link><Link className="rounded border px-4 py-2" href="/contact">Contact</Link></div>
      {!!notices?.length && <><h2 className="mt-6 font-semibold">Latest notices</h2><ul className="text-sm">{notices.map((n) => <li key={n.id}>• {n.title}</li>)}</ul></>}
      <p className="mt-6 rounded-lg border p-4 text-sm">Medical disclaimer: this platform collects structured information for clinician review. It does not diagnose or prescribe. <Link className="underline" href="/disclaimer">Read more</Link></p>
      <footer className="mt-6 flex gap-3 text-xs"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/disclaimer">Disclaimer</Link></footer>
    </Shell>
  );
}
