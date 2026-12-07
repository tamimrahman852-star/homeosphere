import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function assign(fd: FormData) { "use server"; const s = await createClient(); const { error } = await s.rpc("assign_teacher", { p_email: String(fd.get("email")), p_course: String(fd.get("course")) }); redirect("/admin/analytics" + (error ? "?error=" + encodeURIComponent(error.message) : "")); }
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const { data: st } = await supabase.rpc("admin_stats");
  const { data: logs } = await supabase.from("audit_logs").select("*").order("id", { ascending: false }).limit(30);
  const { data: courses } = await supabase.from("courses").select("id,title");
  const labels: Record<string, string> = { patients: "Total patients", students: "Total students", pending_cases: "Pending cases", pending_payments: "Pending payments", active_courses: "Active courses", applications: "Admission applications", verified_practitioners: "Verified practitioners", teachers: "Active teachers" };
  return (<Shell title="Analytics & Audit">{error && <p className="alert alert-error mb-3">{error}</p>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Object.entries(labels).map(([k, l]) => <div key={k} className="card"><p className="font-display text-3xl font-semibold text-brand">{st?.[k] ?? 0}</p><p className="text-xs">{l}</p></div>)}</div>
    <form action={assign} className="card mt-6 grid gap-2"><b>Assign teacher to course (user must be registered)</b><input name="email" type="email" required placeholder="Teacher email" className={inp} /><select name="course" className={inp}>{courses?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select><button className="btn btn-primary">Assign</button></form>
    <h2 className="section-title">Audit log</h2><ul className="text-xs">{logs?.map((l) => <li key={l.id}>{new Date(l.created_at).toLocaleString()} · {l.action} {l.table_name} {l.record_id?.slice(0, 8)} · by {l.actor?.slice(0, 8)}</li>)}</ul></Shell>);
}
