import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { finish } from "@/lib/flash";
import { Shell } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function friendly(e: { message: string; code?: string }) {
  if (e.code === "PGRST202" || /could not find the function/i.test(e.message)) return "Review function is missing in the database. Run migration 0013_applications_review.sql, then try again.";
  if (/forbidden/i.test(e.message)) return "Only an admin can approve or reject applications.";
  if (/application not found/i.test(e.message)) return "This application no longer exists. Refresh the page.";
  return e.message;
}
async function decide(ok: boolean, fd: FormData) {
  const supabase = await createClient();
  const kind = String(fd.get("kind") ?? ""), id = String(fd.get("id") ?? ""), reason = String(fd.get("reason") ?? "").trim();
  const back = "/admin/applications";
  if (!["teacher", "practitioner"].includes(kind) || !UUID.test(id)) return finish(back, { message: "Invalid application." }, "");
  if (!ok && reason.length < 3) return finish(back, { message: "Please write a rejection reason (at least 3 characters)." }, "");
  const { error } = await supabase.rpc(kind === "teacher" ? "review_teacher" : "verify_practitioner", { p_user: id, p_ok: ok, p_reason: ok ? null : reason });
  return finish(back, error ? { message: friendly(error) } : null, ok ? "Application approved" : "Application rejected");
}
async function approve(fd: FormData) { "use server"; return decide(true, fd); }
async function reject(fd: FormData) { "use server"; return decide(false, fd); }
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s: tab = "pending" } = await searchParams;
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
  const badge = (st: string) => st === "pending" ? "bg-amber-100 text-amber-800" : st === "approved" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800";
  const count = (st: string) => withUrl.filter((r) => r.status === st).length;
  const tabs = ["pending", "approved", "rejected", "all"];
  const list = tab === "all" ? withUrl : withUrl.filter((r) => r.status === tab);
  const hid = (r: { kind: string; id: string }) => <><input type="hidden" name="kind" value={r.kind} /><input type="hidden" name="id" value={r.id} /></>;
  return (
    <Shell title="Teacher & practitioner applications" wide>
      {(e1 || e2) && <p className="alert-error">Could not load applications: {(e1 ?? e2)?.message}</p>}
      <p className="mb-3 text-sm text-slate-500">Check the submitted document before approving. Approving grants the role; rejecting needs a reason the applicant will see.</p>
      <div className="scroll-x mb-4 flex gap-2">{tabs.map((t) => <Link key={t} href={`/admin/applications?s=${t}`} className={`${tab === t ? "btn" : "btn-outline"} btn-sm shrink-0 capitalize`}>{t}{t !== "all" && ` (${count(t)})`}</Link>)}</div>
      <div className="space-y-3">{list.map((r) => (
        <div key={r.kind + r.id} className="card text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><b>{r.name ?? "Unnamed"} <span className="font-normal text-slate-500">{r.phone}</span></b><span className="flex gap-2"><span className="badge">{r.kind}</span><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge(r.status)}`}>{r.status}</span></span></div>
          <p className="mt-1">{r.qual}</p>{r.extra && <p className="text-slate-500">{r.extra}</p>}
          {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-medium text-teal-700 underline dark:text-teal-300">View document</a> : <p className="mt-1 text-xs text-amber-700">No document uploaded</p>}
          {r.status === "rejected" && <p className="mt-1 text-red-700">Rejected: {r.reason}</p>}
          <div className="mt-3 flex flex-wrap items-start gap-2">
            {r.status !== "approved" && <form action={approve} className="w-full sm:w-auto">{hid(r)}<SubmitButton className="btn btn-ok w-full sm:w-auto">Approve</SubmitButton></form>}
            {r.status !== "rejected" && <form action={reject} className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[260px] sm:flex-1 sm:flex-row">{hid(r)}
              <input name="reason" required minLength={3} placeholder={r.status === "approved" ? "Reason for revoking approval" : "Rejection reason (required)"} className="field flex-1" />
              <SubmitButton className="btn btn-danger">{r.status === "approved" ? "Revoke" : "Reject"}</SubmitButton></form>}
          </div>
        </div>))}
        {!list.length && <p className="text-sm text-slate-500">No {tab === "all" ? "" : tab + " "}applications.</p>}</div>
    </Shell>);
}
