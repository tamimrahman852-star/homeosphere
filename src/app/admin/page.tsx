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
    courses: { title: s(fd, "title"), description: s(fd, "description"), fee: Number(fd.get("fee") || 0), college_id: s(fd, "college_id"), is_published: true },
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
  const { data: pend } = await supabase.from("practitioner_profiles").select("user_id,qualification,registration_no,profiles(full_name)").eq("verification_status", "pending");
  const { data: subs } = await supabase.from("patient_cases").select("id,submitted_at").eq("status", "submitted").order("submitted_at");
  const { data: vps } = await supabase.from("practitioner_profiles").select("user_id,profiles(full_name)").eq("verification_status", "verified");
  const [{ data: colleges }, { data: courses }, { data: pays }, { data: adms }, { count: logCount }] = await Promise.all([
    supabase.from("colleges").select("id,name"), supabase.from("courses").select("id,title"),
    supabase.from("payments").select("id,method,sender_number,transaction_id,amount,profiles(full_name)").eq("status", "pending"),
    supabase.from("admissions").select("id,status,courses(title),profiles(full_name),invoices(status)").eq("status", "submitted"),
    supabase.from("invite_access_logs").select("id", { count: "exact", head: true }),
  ]);
  const F = ({ table, title, children }: { table: string; title: string; children: React.ReactNode }) => (
    <form action={addRow} className="mb-4 grid gap-2 card !p-3"><b>{title}</b><input type="hidden" name="table" value={table} />{children}<SubmitButton className="btn w-full">Add</SubmitButton></form>);
  return (
    <Shell title="Admin">
      <p className="mb-3 text-sm"><a className="font-medium text-teal-700 underline-offset-2 hover:underline dark:text-teal-300" href="/admin/questions">Question Builder</a> · Invite accesses logged: {logCount ?? 0}</p>
      {error && <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <h2 className="font-semibold">Practitioners awaiting verification (check documents yourself first)</h2>
      {pend?.map((p: any) => <div key={p.user_id} className="my-2 card !p-3 text-sm">{p.profiles?.full_name} · {p.qualification} · reg: {p.registration_no}
        <form action={verifyPractitioner} className="mt-1 flex gap-2"><input type="hidden" name="id" value={p.user_id} /><SubmitButton name="ok" value="1" className="btn !from-green-600 !to-green-700 !px-3 !py-1">Verify</SubmitButton><SubmitButton name="ok" value="0" className="btn !from-red-600 !to-red-700 !px-3 !py-1">Reject</SubmitButton></form></div>)}
      {!pend?.length && <p className="text-sm text-slate-500">None.</p>}
      <h2 className="mt-4 font-semibold">Submitted cases: assign to practitioner</h2>
      {subs?.map((c) => <form key={c.id} action={assignCase} className="my-2 flex gap-2 card !p-3 text-sm"><input type="hidden" name="case" value={c.id} /><span>Case {c.id.slice(0, 8)}</span>
        <select name="practitioner" className="rounded border text-slate-900">{vps?.map((v: any) => <option key={v.user_id} value={v.user_id}>{v.profiles?.full_name}</option>)}</select><SubmitButton className="btn !px-3 !py-1">Assign</SubmitButton></form>)}
      {!subs?.length && <p className="text-sm text-slate-500">None.</p>}
      <h2 className="mt-4 font-semibold">Pending payments</h2>
      {pays?.map((p: any) => <div key={p.id} className="my-2 card !p-3 text-sm">{p.profiles?.full_name} · {p.method} · {p.sender_number} · txn {p.transaction_id} · ৳{p.amount}
        <form action={reviewPayment} className="mt-1 flex gap-2"><input type="hidden" name="id" value={p.id} /><SubmitButton name="ok" value="1" className="btn !from-green-600 !to-green-700 !px-3 !py-1">Verify</SubmitButton><SubmitButton name="ok" value="0" className="btn !from-red-600 !to-red-700 !px-3 !py-1">Reject</SubmitButton></form></div>)}
      {!pays?.length && <p className="text-sm text-slate-500">None.</p>}
      <h2 className="mt-4 font-semibold">Admissions to review</h2>
      {adms?.map((a: any) => { const inv = Array.isArray(a.invoices) ? a.invoices[0] : a.invoices; return (
        <div key={a.id} className="my-2 card !p-3 text-sm">{a.profiles?.full_name} → {a.courses?.title} · invoice: <b>{inv?.status}</b>
          <form action={reviewAdmission} className="mt-1 flex flex-wrap gap-2"><input type="hidden" name="id" value={a.id} /><input name="reason" placeholder="Rejection reason" className="field !w-auto !py-1" />
            <SubmitButton name="ok" value="1" className="btn !from-green-600 !to-green-700 !px-3 !py-1">Approve</SubmitButton><SubmitButton name="ok" value="0" className="btn !from-red-600 !to-red-700 !px-3 !py-1">Reject</SubmitButton></form></div>); })}
      {!adms?.length && <p className="text-sm text-slate-500">None.</p>}
      <div className="mt-6">
        <F table="colleges" title="Add college (use verified data only)"><input name="name" required placeholder="Name" className={inp} /><input name="division" placeholder="Division" className={inp} /><input name="district" placeholder="District" className={inp} /><input name="address" placeholder="Address" className={inp} /><input name="phone" placeholder="Phone" className={inp} /><input name="email" placeholder="Email" className={inp} /><input name="website" placeholder="Website" className={inp} /><input name="approval_info" placeholder="Approval info (verified)" className={inp} /><textarea name="description" placeholder="Description" className={inp} /></F>
        <F table="courses" title="Add course"><input name="title" required placeholder="Title" className={inp} /><textarea name="description" placeholder="Description" className={inp} /><input name="fee" type="number" min="0" placeholder="Fee (BDT)" className={inp} /><select name="college_id" className={inp}><option value="">No college</option>{colleges?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></F>
        <F table="notices" title="Add notice"><input name="title" required placeholder="Title" className={inp} /><textarea name="body" placeholder="Body" className={inp} /></F>
        <F table="whatsapp_groups" title="Add WhatsApp group (link visible only to enrolled students)"><select name="course_id" required className={inp}>{courses?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select><input name="name" required placeholder="Group name" className={inp} /><textarea name="description" placeholder="Description" className={inp} /><input name="invite_link" required placeholder="https://chat.whatsapp.com/..." className={inp} /></F>
      </div>
    </Shell>);
}
