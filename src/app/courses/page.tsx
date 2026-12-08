import { GraduationCap, ArrowRight } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("id,title,description,fee").eq("is_published", true);
  return (
    <Shell title="Courses" subtitle="Browse published courses and apply online." wide>
      <ul className="grid gap-4 sm:grid-cols-2">{data?.map((c: any) => (
        <li key={c.id} className="card card-hover flex flex-col">
          <div className="flex items-start gap-3"><span className="icon-chip"><GraduationCap size={20} /></span><h2 className="pt-1.5 text-lg font-bold leading-snug">{c.title}</h2></div>
          {c.description && <p className="mt-3 line-clamp-4 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{c.description}</p>}
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div><span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">Fee</span><span className="text-xl font-bold text-teal-700 dark:text-teal-300">৳{c.fee}</span></div>
            <Link href={`/courses/${c.id}`} className="btn">View &amp; apply <ArrowRight size={16} /></Link></div></li>))}
        {!data?.length && <li className="empty sm:col-span-2">No courses published yet.</li>}</ul>
    </Shell>);
}
