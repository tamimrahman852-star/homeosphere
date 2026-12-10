import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { Shell, inp } from "@/components/Shell";
import AdminTabs from "@/components/AdminTabs";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
const FILTERS = ["all", "published", "draft", "closed"] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ f?: string; q?: string }> }) {
  const sp = await searchParams;
  const f = (FILTERS as readonly string[]).includes(sp.f ?? "") ? sp.f! : "all", q = (sp.q ?? "").trim().slice(0, 60).toLowerCase();
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const [{ data: courses }, { data: adms }, { data: enr }] = await Promise.all([
    supabase.from("courses").select("id,title,fee,is_published,admissions_open,seats,start_date,category,created_at").order("created_at", { ascending: false }),
    supabase.from("admissions").select("course_id,status"), supabase.from("enrollments").select("course_id"),
  ]);
  const cnt = (rows: any[] | null, id: string, st?: string) => (rows ?? []).filter((r) => r.course_id === id && (!st || r.status === st)).length;
  const state = (c: any) => (!c.is_published ? "draft" : c.admissions_open ? "published" : "closed");
  const all = courses ?? [];
  const list = all.filter((c) => (f === "all" || state(c) === f) && (!q || c.title.toLowerCase().includes(q) || (c.category ?? "").toLowerCase().includes(q)));
  const n = (s: string) => all.filter((c) => s === "all" || state(c) === s).length;
  return (
    <Shell title="Courses" subtitle="All courses you have created. Open one to edit details, instructors and the application form." wide>
      <AdminTabs active="courses" />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map((x) => <Link key={x} href={`/admin/courses?f=${x}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`${f === x ? "btn" : "btn-outline"} btn-sm capitalize`}>{x} ({n(x)})</Link>)}
        <form action="/admin/courses" className="ml-auto flex w-full gap-2 sm:w-auto"><input type="hidden" name="f" value={f} /><input name="q" defaultValue={q} placeholder="Search courses" className={`${inp} sm:w-56`} /><button className="btn-outline" aria-label="Search"><Search size={16} /></button></form>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{list.map((c) => {
        const s = state(c), pend = cnt(adms, c.id, "submitted");
        return (
          <Link key={c.id} href={`/admin/courses/${c.id}`} className="card card-hover text-sm"><div className="flex items-start justify-between gap-2"><b className="text-base leading-snug">{c.title}</b><span className={`badge capitalize ${s === "published" ? "!bg-emerald-100 !text-emerald-700" : s === "draft" ? "!bg-amber-100 !text-amber-800" : "!bg-slate-200 !text-slate-600"}`}>{s}</span></div>
            <p className="muted mt-1">{c.category ?? "No category"} · ৳{c.fee}{c.start_date && ` · starts ${c.start_date}`}</p>
            <p className="mt-3 flex flex-wrap gap-3 text-xs"><span className={pend ? "font-bold text-amber-600" : ""}>Pending: <b>{pend}</b></span><span>Approved: <b>{cnt(adms, c.id, "approved")}</b></span><span>Enrolled: <b>{cnt(enr, c.id)}</b></span>{c.seats && <span>Seats: <b>{c.seats}</b></span>}</p></Link>); })}
        {!list.length && <p className="empty md:col-span-2 lg:col-span-3">{all.length ? "No course matches this filter." : "No courses yet. Use the “Create course” tab to add the first one."}</p>}</div>
    </Shell>);
}
