import { redirect } from "next/navigation";
import { finish } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim() || null;
async function guard() {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  return supabase;
}
async function addRow(fd: FormData) {
  "use server";
  const supabase = await guard();
  const t = String(fd.get("table"));
  const rows: Record<string, any> = {
    colleges: { name: s(fd, "name"), district: s(fd, "district"), division: s(fd, "division"), address: s(fd, "address"), phone: s(fd, "phone"), email: s(fd, "email"), website: s(fd, "website"), description: s(fd, "description"), approval_info: s(fd, "approval_info"), is_published: true },
    courses: { title: s(fd, "title"), description: s(fd, "description"), fee: Number(fd.get("fee") || 0), is_published: true },
    notices: { title: s(fd, "title"), body: s(fd, "body") },
    whatsapp_groups: { course_id: s(fd, "course_id"), name: s(fd, "name"), description: s(fd, "description"), invite_link: s(fd, "invite_link") },
  };
  if (!rows[t]) return;
  const { error } = await supabase.from(t).insert(rows[t]);
  return finish("/admin", error, "Done successfully");
}
async function verifyPractitioner(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.rpc("verify_practitioner", { p_user: String(fd.get("id")), p_ok: fd.get("ok") === "1" });
  return finish("/admin", error, "Done successfully");
}
async function assignCase(fd: FormData) {
  "use server";
  const supabase = await guard();
  const { error } = await supabase.from("case_assignments").insert({ case_id: String(fd.get("case")), practitioner_id: String(fd.get("practitioner")) });
  return finish("/admin", error, "Done successfully");
}
async function reviewPayment(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_payment", { p_payment: String(fd.get("id")), p_ok: fd.get("ok") === "1" });
  return finish("/admin", error, "Done successfully");
}
async function reviewAdmission(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_admission", { p_adm: String(fd.get("id")), p_ok: fd.get("ok") === "1", p_reason: s(fd, "reason") });
  return finish("/admin", error, "Done successfully");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await guard();
  const { data: pend } = await supabase.from("practitioner_profiles").select("user_id,qualification,registration_no,profiles!user_id(full_name)").eq("verification_status", "pending");
  const { data: subs } = await supabase.from("patient_cases").select("id,submitted_at").eq("status", "submitted").order("submitted_at");
  const { data: vps } = await supabase.from("practitioner_profiles").select("user_id,profiles!user_id(full_name)").eq("verification_status", "verified");
  const [{ data: colleges }, { data: courses }, { data: pays }, { data: adms }, { count: logCount }] = await Promise.all([
    supabase.from("colleges").select("id,name"), supabase.from("courses").select("id,title"),
    supabase.from("payments").select("id,method,sender_number,transaction_id,amount,profiles!user_id(full_name)").eq("status", "pending"),
    supabase.from("admissions").select("id,status,name_en,college_name,dhms_year,whatsapp,class_930,note,courses(title),profiles(full_name),invoices(status)").eq("status", "submitted"),
    supabase.from("invite_access_logs").select("id", { count: "exact", head: true }),
  ]);
  const F = ({ table, title, children }: { table: string; title: string; children: React.ReactNode }) => (
    <form action={addRow} className="card mb-4 grid gap-3"><b className="text-base">{title}</b><input type="hidden" name="table" value={table} />{children}<SubmitButton className="btn w-full">Add</SubmitButton></form>);
  return (
    <Shell title="Admin">
      <div className="mb-6 grid gap-2 sm:grid-cols-3"><a className="card card-hover !p-3.5 text-sm font-semibold" href="/admin/courses">Course management (create, form, admissions) →</a><a className="card card-hover !p-3.5 text-sm font-semibold" href="/admin/applications">Teacher &amp; practitioner applications →</a><a className="card card-hover !p-3.5 text-sm font-semibold" href="/admin/questions">Question Builder →</a><div className="card !p-3.5 text-sm"><span className="block text-xs text-slate-500">Invite accesses logged</span><b className="text-xl">{logCount ?? 0}</b></div></div>
      {error && <p className="alert-error">{error}</p>}
      
      <h2 className="h2">Submitted cases: assign to practitioner</h2>
      {subs?.map((c) => <form key={c.id} action={assignCase} className="card my-3 flex flex-col gap-2 text-sm sm:flex-row sm:items-center"><input type="hidden" name="case" value={c.id} /><span className="font-semibold sm:mr-auto">Case {c.id.slice(0, 8)}</span>
        <select name="practitioner" className="field sm:!w-auto sm:min-w-[12rem]">{vps?.map((v: any) => <option key={v.user_id} value={v.user_id}>{v.profiles?.full_name}</option>)}</select><SubmitButton className="btn">Assign</SubmitButton></form>)}
      {!subs?.length && <p className="text-sm text-slate-500">None.</p>}
      <h2 className="h2">Pending payments</h2>
      {pays?.map((p: any) => <div key={p.id} className="card my-3 text-sm">{p.profiles?.full_name} · {p.method} · {p.sender_number} · txn {p.transaction_id} · ৳{p.amount}
        <form action={reviewPayment} className="mt-3 grid grid-cols-2 gap-2 sm:flex"><input type="hidden" name="id" value={p.id} /><SubmitButton name="ok" value="1" className="btn btn-ok">Verify</SubmitButton><SubmitButton name="ok" value="0" className="btn btn-danger">Reject</SubmitButton></form></div>)}
      {!pays?.length && <p className="text-sm text-slate-500">None.</p>}
      <h2 className="h2">Admissions to review</h2>
      {adms?.map((a: any) => { const inv = Array.isArray(a.invoices) ? a.invoices[0] : a.invoices; return (
        <div key={a.id} className="card my-3 text-sm"><b>{a.name_en ?? a.profiles?.full_name}</b> → {a.courses?.title} · invoice: <b>{inv?.status}</b><p className="text-xs text-slate-500">College: {a.college_name ?? "-"} · Year: {a.dhms_year ?? "-"} · WhatsApp: {a.whatsapp ?? "-"} · 9:30pm class: {a.class_930 === null ? "-" : a.class_930 ? "Yes" : "No"}{a.note ? ` · Note: ${a.note}` : ""}</p>
          <form action={reviewAdmission} className="mt-3 grid grid-cols-2 gap-2 sm:flex"><input type="hidden" name="id" value={a.id} /><input name="reason" placeholder="Rejection reason" className="field col-span-2 sm:flex-1" />
            <SubmitButton name="ok" value="1" className="btn btn-ok">Approve</SubmitButton><SubmitButton name="ok" value="0" className="btn btn-danger">Reject</SubmitButton></form></div>); })}
      {!adms?.length && <p className="text-sm text-slate-500">None.</p>}
      <h2 className="h2">Add content</h2><div className="grid gap-4 md:grid-cols-2 [&>form]:mb-0">
        <F table="colleges" title="Add college (use verified data only)"><input name="name" required placeholder="Name" className={inp} /><input name="division" placeholder="Division" className={inp} /><input name="district" placeholder="District" className={inp} /><input name="address" placeholder="Address" className={inp} /><input name="phone" placeholder="Phone" className={inp} /><input name="email" placeholder="Email" className={inp} /><input name="website" placeholder="Website" className={inp} /><input name="approval_info" placeholder="Approval info (verified)" className={inp} /><textarea name="description" placeholder="Description" className={inp} /></F>
        <F table="courses" title="Add course"><input name="title" required placeholder="Title" className={inp} /><textarea name="description" placeholder="Description" className={inp} /><input name="fee" type="number" min="0" placeholder="Fee (BDT)" className={inp} /></F>
        <F table="notices" title="Add notice"><input name="title" required placeholder="Title" className={inp} /><textarea name="body" placeholder="Body" className={inp} /></F>
        <F table="whatsapp_groups" title="Add WhatsApp group (link visible only to enrolled students)"><select name="course_id" required className={inp}>{courses?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select><input name="name" required placeholder="Group name" className={inp} /><textarea name="description" placeholder="Description" className={inp} /><input name="invite_link" required placeholder="https://chat.whatsapp.com/..." className={inp} /></F>
      </div>
    </Shell>);
}
