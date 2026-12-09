import Link from "next/link";
import { CalendarDays, Clock, Monitor } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const bn = (await siteLang()) === "bn", T = (b: string, e: string) => (bn ? b : e);
  const { data: courses } = await supabase.from("courses").select("id,title,subtitle,description,fee,category,level,mode,duration_text,start_date,seats,admissions_open,application_deadline").eq("is_published", true).order("created_at", { ascending: false });
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Shell title={T("কোর্সসমূহ", "Courses")} subtitle={T("আপনার পছন্দের কোর্সে আবেদন করুন", "Browse and apply")} wide>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{courses?.map((c) => {
        const closed = !c.admissions_open || (c.application_deadline && c.application_deadline < today);
        return (
          <Link key={c.id} href={`/courses/${c.id}`} className="card card-hover flex flex-col gap-2 text-sm">
            <div className="flex flex-wrap items-center gap-1.5">{c.category && <span className="badge">{c.category}</span>}{c.level && <span className="badge">{c.level}</span>}<span className={`badge ${closed ? "!bg-slate-200 !text-slate-600" : "!bg-emerald-100 !text-emerald-700"}`}>{closed ? T("বন্ধ", "Closed") : T("ভর্তি চলছে", "Open")}</span></div>
            <b className="text-base leading-snug">{c.title}</b>{c.subtitle && <span className="muted">{c.subtitle}</span>}
            <p className="line-clamp-3 text-slate-600 dark:text-slate-300">{c.description}</p>
            <div className="muted mt-auto flex flex-wrap gap-x-3 gap-y-1 pt-2 text-xs">{c.duration_text && <span className="inline-flex items-center gap-1"><Clock size={12} />{c.duration_text}</span>}{c.start_date && <span className="inline-flex items-center gap-1"><CalendarDays size={12} />{c.start_date}</span>}<span className="inline-flex items-center gap-1"><Monitor size={12} />{c.mode}</span></div>
            <span className="text-lg font-bold text-teal-700 dark:text-teal-300">{Number(c.fee) === 0 ? T("বিনামূল্যে", "Free") : `৳${c.fee}`}</span></Link>); })}
        {!courses?.length && <p className="empty sm:col-span-2 lg:col-span-3">{T("এখনো কোনো কোর্স প্রকাশিত হয়নি।", "No courses published yet.")}</p>}</div>
    </Shell>);
}
