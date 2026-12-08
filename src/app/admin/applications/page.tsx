import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { finish } from "@/lib/flash";
import { Shell } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
export const dynamic = "force-dynamic";
async function review(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const ok = fd.get("ok") === "1", reason = String(fd.get("reason") ?? "").trim();
  if (!ok && !reason) return finish("/admin/applications", { message: "Please write a rejection reason." }, "");
  const fn = fd.get("kind") === "teacher" ? "review_teacher" : "verify_practitioner";
  const { error } = await supabase.rpc(fn, { p_user: String(fd.get("id")), p_ok: ok, p_reason: reason || null });
  return finish("/admin/applications", error, ok ? "Application approved" : "Application rejected");
}
export default async function Page() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (!admin) redirect("/dashboard");
  const [{ data: pr, error: e1 }, { data: te, error: e2 }] = await Promise.all([
    supabase.from("practitioner_profiles").select("user_id,qualification,registration_no,bio,document_path,verification_status,rejection_reason,profiles!user_id(full_name,phone)").order("updated_at", { ascending: false }),
    supabase.from("teacher_applications").select("user_id,qualification,subjects,experience,document_path,status,rejection_reason,profiles!user_id(full_name,phone)").order("updated_at", { ascending: false }),
  ]);
  const rows = [
    ...(pr ?? []).map((x: any) => ({ kind: "practitioner", id: x.user_id, status: x.verification_status === "verified" ? "approved" : x.verification_status, name: x.profiles?.full_name, phone: x.profiles?.phone, qual: x.qualification, extra: [x.registration_no && `Reg: ${x.registration_no}`, x.bio].filter(Boolean).join(" · "), doc: x.document_path, reason: x.rejection_reason })),
    ...(te ?? []).map((x: any) => ({ kind: "teacher", id: x.user_id, status: x.status, name: x.profiles?.full_name, phone: x.profiles?.phone, qual: x.qualification, extra: [x.subjects && `Subjects: ${x.subjects}`, x.experience].filter(Boolean).join(" · "), doc: x.document_path, reason: x.rejection_reason })),
  ];
  const withUrl = await Promise.all(rows.map(async (r) => ({ ...r, url: r.doc ? (await supabase.storage.from("credentials").createSignedUrl(r.doc, 600)).data?.signedUrl : null })));
  const order: Record<string, number> = { pending: 0, rejected: 1, approved: 2 };
  withUrl.sort((a, b) => order[a.status] - order[b.status]);
  const badge = (s: string) => s === "pending" ? "bg-amber-100 text-amber-800" : s === "approved" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800";
  return (
    <Shell title="Teacher & practitioner applications" wide>
      {(e1 || e2) && <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">Could not load applications: {(e1 ?? e2)?.message}</p>}
      <p className="mb-4 text-sm text-slate-500">Check the submitted document before approving. Approving grants the role; rejecting needs a reason the applicant will see.</p>
      <div className="space-y-3">{withUrl.map((r) => (
        <div key={r.kind + r.id} className="card text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><b>{r.name ?? "Unnamed"} <span className="font-normal text-slate-500">{r.phone}</span></b><span className="flex gap-2"><span className="badge">{r.kind}</span><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge(r.status)}`}>{r.status}</span></span></div>
          <p className="mt-1">{r.qual}</p>{r.extra && <p className="text-slate-500">{r.extra}</p>}
          {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-medium text-teal-700 underline dark:text-teal-300">View document</a> : <p className="mt-1 text-xs text-amber-700">No document uploaded</p>}
          {r.status === "rejected" && <p className="mt-1 text-red-700">Rejected: {r.reason}</p>}
          {r.status !== "approved" && (
            <form action={review} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="kind" value={r.kind} /><input type="hidden" name="id" value={r.id} />
              <input name="reason" placeholder="Rejection reason (required to reject)" className="field flex-1 !py-1.5" />
              <SubmitButton name="ok" value="1" className="btn btn-ok btn-sm">Approve</SubmitButton><SubmitButton name="ok" value="0" className="btn btn-danger btn-sm">Reject</SubmitButton></form>)}
        </div>))}
        {!withUrl.length && <p className="text-sm text-slate-500">No applications yet.</p>}</div>
    </Shell>);
}
