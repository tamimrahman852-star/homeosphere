import Link from "next/link";
import { config } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
import { HeartPulse, GraduationCap, Building2, ShieldCheck, ClipboardList, MessageCircle } from "lucide-react";
export const dynamic = "force-dynamic";
const features = [
  { i: ClipboardList, t: "Smart case taking", d: "Structured, bilingual questionnaires with draft saving and a printable summary for your practitioner." },
  { i: HeartPulse, t: "Verified practitioners", d: "Only practitioners whose credentials an administrator has verified are shown as verified." },
  { i: GraduationCap, t: "DHMS learning", d: "Courses, lessons, assignments, exams and certificates in one place." },
  { i: Building2, t: "College directory", d: "Browse administrator-verified college information and apply for courses." },
  { i: ShieldCheck, t: "Privacy first", d: "Row-level security and private storage keep medical data restricted." },
  { i: MessageCircle, t: "Class groups", d: "Paid, approved students get access to their course WhatsApp group." },
];
export default async function Home() {
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  const { data } = await s.from("website_settings").select("key,value");
  const g = (k: string, d = "") => data?.find((x) => x.key === k)?.value || d;
  const { data: notices } = await s.from("notices").select("id,title").eq("is_published", true).order("created_at", { ascending: false }).limit(3);
  return (
    <Shell wide>
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-800 to-blue-900 p-8 text-white shadow-xl sm:p-14">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <span className="badge !bg-white/15 !text-white">{config.appName}</span>
        <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">{g("hero_title", "Homeopathy care and education")}</h1>
        <p className="mt-4 max-w-xl text-lg text-teal-50/90">{g("hero_subtitle", "Structured case taking and DHMS learning")}</p>
        <div className="mt-8 flex flex-wrap gap-3">{user ? <Link href="/dashboard" className="inline-flex items-center rounded-xl bg-white px-5 py-2.5 font-semibold text-teal-800 shadow-lg transition hover:-translate-y-0.5">Go to dashboard</Link> : <><Link href="/register" className="inline-flex items-center rounded-xl bg-white px-5 py-2.5 font-semibold text-teal-800 shadow-lg transition hover:-translate-y-0.5">Get started</Link><Link href="/login" className="inline-flex items-center rounded-xl border border-white/40 px-5 py-2.5 font-semibold text-white transition hover:bg-white/10">Login</Link></>}<Link href="/courses" className="inline-flex items-center rounded-xl border border-white/40 px-5 py-2.5 font-semibold text-white transition hover:bg-white/10">Explore courses</Link></div>
      </section>
      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => <div key={f.t} className="tile"><span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300"><f.i size={22} /></span><b className="text-lg">{f.t}</b><p className="text-sm text-slate-600 dark:text-slate-400">{f.d}</p></div>)}
      </section>
      {!!notices?.length && <section className="mt-10"><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">Latest notices</h2><Link href="/notices" className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-300">View all</Link></div><div className="grid gap-3 sm:grid-cols-3">{notices.map((n) => <div key={n.id} className="card text-sm font-medium">{n.title}</div>)}</div></section>}
      <section className="card mt-10 !border-amber-200 !bg-amber-50/80 text-sm text-amber-900 dark:!bg-amber-950/40 dark:text-amber-100"><b>Medical disclaimer:</b> this platform collects structured information for review by qualified practitioners. It does not diagnose or prescribe. In an emergency contact emergency services immediately. <Link className="underline" href="/disclaimer">Read more</Link></section>
    </Shell>
  );
}
