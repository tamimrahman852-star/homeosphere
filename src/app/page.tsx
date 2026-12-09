import Link from "next/link";
import { config } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
import { HeartPulse, GraduationCap, Building2, ShieldCheck, ClipboardList, MessageCircle, ArrowRight, Bell, BookOpenText, AlertTriangle } from "lucide-react";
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
      <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-teal-600 via-teal-800 to-blue-950 px-5 py-10 text-white shadow-2xl shadow-teal-950/30 sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-teal-300/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 -z-10 h-80 w-80 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-[.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]" />
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/20 backdrop-blur"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px] shadow-emerald-300" />{config.appName}</span>
        <h1 className="mt-5 max-w-2xl text-[2rem] font-bold leading-[1.15] tracking-tight sm:text-5xl">{g("hero_title", "Homeopathy care and education")}</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-teal-50/85 sm:text-lg">{g("hero_subtitle", "Structured case taking and DHMS learning")}</p>
        <div className="mt-8 grid gap-3 sm:flex sm:flex-wrap">
          {user
            ? <Link href="/dashboard" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white px-6 font-semibold text-teal-900 shadow-lg transition hover:-translate-y-0.5 active:scale-[.98]">Go to dashboard <ArrowRight size={18} /></Link>
            : <><Link href="/register" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white px-6 font-semibold text-teal-900 shadow-lg transition hover:-translate-y-0.5 active:scale-[.98]">Get started <ArrowRight size={18} /></Link><Link href="/login" className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/30 bg-white/5 px-6 font-semibold text-white backdrop-blur transition hover:bg-white/15">Login</Link></>}
          <Link href="/courses" className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/30 bg-white/5 px-6 font-semibold text-white backdrop-blur transition hover:bg-white/15">Explore courses</Link>
        </div>
      </section>
      <section className="mt-6 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-4">
        {[["/repertory", BookOpenText, "Repertory"], ["/colleges", Building2, "Colleges (Soon)"], ["/practitioners", HeartPulse, "Practitioners"]].map(([h, I, l]: any) => (
          <Link key={h} href={h} className="card card-hover flex flex-col items-center gap-2 !p-3 text-center text-xs font-semibold sm:flex-row sm:!p-4 sm:text-left sm:text-sm"><span className="icon-chip"><I size={20} /></span>{l}</Link>))}
      </section>
      <h2 className="section-title !mt-10">Everything in one place</h2>
      <section className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {features.map((f) => <div key={f.t} className="card flex gap-4 sm:flex-col sm:gap-3"><span className="icon-chip !h-11 !w-11"><f.i size={22} /></span><div><b className="text-base sm:text-lg">{f.t}</b><p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{f.d}</p></div></div>)}
      </section>
      {!!notices?.length && <section className="mt-10"><div className="mb-3 flex items-end justify-between"><h2 className="text-xl font-bold">Latest notices</h2><Link href="/notices" className="link inline-flex items-center gap-1 text-sm">View all <ArrowRight size={14} /></Link></div><div className="grid gap-3 sm:grid-cols-3">{notices.map((n) => <Link href="/notices" key={n.id} className="card card-hover flex items-start gap-3 text-sm font-medium"><span className="icon-chip !h-8 !w-8"><Bell size={16} /></span><span className="pt-1">{n.title}</span></Link>)}</div></section>}
      <section className="mt-10 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100"><AlertTriangle size={20} className="mt-0.5 shrink-0" /><p><b>Medical disclaimer:</b> this platform collects structured information for review by qualified practitioners. It does not diagnose or prescribe. In an emergency contact emergency services immediately. <Link className="font-semibold underline" href="/disclaimer">Read more</Link></p></section>
    </Shell>
  );
}
