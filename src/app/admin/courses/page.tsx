import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { createClient } from "@/lib/supabase/server";
import { CourseFields } from "./CourseFields";
import SubmitButton from "@/components/SubmitButton";
import { saveCourse } from "./actions";
export const dynamic = "force-dynamic";

export default async function Page() {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const [{ data: courses }, { data: adms }, { data: enr }] = await Promise.all([
    supabase.from("courses").select("id,title,fee,is_published,admissions_open,seats,start_date,category,created_at").order("created_at", { ascending: false }),
    supabase.from("admissions").select("course_id,status"), supabase.from("enrollments").select("course_id"),
  ]);
  const cnt = (rows: any[] | null, id: string, st?: string) => (rows ?? []).filter((r) => r.course_id === id && (!st || r.status === st)).length;
  return (
    <Shell title="Course management" subtitle="Create courses, define the application form, assign instructors and run admissions." wide>
      <div className="mb-6 grid gap-3 md:grid-cols-2">{courses?.map((c) => (
        <Link key={c.id} href={`/admin/courses/${c.id}`} className="card card-hover text-sm"><div className="flex items-start justify-between gap-2"><b className="text-base leading-snug">{c.title}</b><span className={`badge ${c.is_published ? "" : "!bg-amber-100 !text-amber-800"}`}>{c.is_published ? (c.admissions_open ? "Open" : "Closed") : "Draft"}</span></div>
          <p className="muted mt-1">{c.category ?? "—"} · ৳{c.fee}{c.start_date && ` · starts ${c.start_date}`}</p>
          <p className="mt-2 flex flex-wrap gap-3 text-xs"><span>Pending: <b>{cnt(adms, c.id, "submitted")}</b></span><span>Approved: <b>{cnt(adms, c.id, "approved")}</b></span><span>Enrolled: <b>{cnt(enr, c.id)}</b></span>{c.seats && <span>Seats: <b>{c.seats}</b></span>}</p></Link>))}
        {!courses?.length && <p className="empty md:col-span-2">No courses yet. Create the first one below.</p>}</div>
      <form action={saveCourse} className="card grid gap-3"><b className="text-base">Create a new course</b><CourseFields /><SubmitButton className="btn w-full">Create course</SubmitButton></form>
    </Shell>
  );
}
