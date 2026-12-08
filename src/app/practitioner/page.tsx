import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
import { uploadCredential } from "@/lib/upload";
import ApplicationStatus from "@/components/ApplicationStatus";
export const dynamic = "force-dynamic";
async function apply(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const up = await uploadCredential(supabase, user.id, fd.get("document"));
  if (up.error) { await flash("error", up.error); redirect("/practitioner"); }
  const row: Record<string, unknown> = { qualification: String(fd.get("qualification")).trim(), registration_no: String(fd.get("registration_no") || "").trim(), bio: String(fd.get("bio") || "").trim(), verification_status: "pending", rejection_reason: null, updated_at: new Date().toISOString() };
  if (up.path) row.document_path = up.path;
  const { data: existing } = await supabase.from("practitioner_profiles").select("user_id").eq("user_id", user.id).maybeSingle();
  const { error } = existing ? await supabase.from("practitioner_profiles").update(row).eq("user_id", user.id) : await supabase.from("practitioner_profiles").insert({ user_id: user.id, ...row });
  if (error) { await flash("error", "Could not submit: " + error.message); redirect("/practitioner"); }
  await flash("success", "Application submitted. Status: pending admin review / আবেদন জমা হয়েছে");
  redirect("/practitioner");
}
async function addNote(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from("practitioner_reviews").insert({ case_id: String(fd.get("case")), practitioner_id: user!.id, note: String(fd.get("note")) });
  await flash("success", "Note added");
  redirect("/practitioner");
}
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: me } = await supabase.from("practitioner_profiles").select("*").eq("user_id", user.id).maybeSingle();
  const { data: ok } = await supabase.rpc("is_verified_practitioner");
  const { data: asg } = ok ? await supabase.from("case_assignments").select("case_id").eq("practitioner_id", user.id) : { data: [] };
  const assigned = (asg ?? []).map((a) => a.case_id);
  const { data: cases } = assigned.length ? await supabase.from("patient_cases").select("id,submitted_at,questionnaire_snapshot,practitioner_reviews(note)").in("id", assigned).neq("status", "draft") : { data: [] };
  return (
    <Shell title="Practitioner Portal">
      {me && <ApplicationStatus status={me.verification_status} reason={me.rejection_reason} label="Practitioner" />}
      {(!me || me.verification_status === "rejected") && (
        <form action={apply} className="card grid gap-2"><p className="text-sm">{me ? "Update your details and apply again." : "Submit your qualification. You are shown as verified only after admin verification."}</p>
          <input name="qualification" required defaultValue={me?.qualification ?? ""} placeholder="Qualification (e.g. DHMS, BHMS)" className={inp} /><input name="registration_no" defaultValue={me?.registration_no ?? ""} placeholder="Registration no." className={inp} /><textarea name="bio" defaultValue={me?.bio ?? ""} placeholder="Short bio" className={inp} />
          <label className="text-xs text-slate-500">Credential document (PDF/JPG/PNG, max 5MB)<input type="file" name="document" accept=".pdf,.jpg,.jpeg,.png" className="mt-1 block w-full text-sm" /></label>
          <SubmitButton className="btn w-full">{me ? "Apply again" : "Submit for verification"}</SubmitButton></form>)}
      {ok && (<><h2 className="h2 !mt-2">Assigned cases</h2>
        {(cases as any[])?.map((c) => (<details key={c.id} className="card my-3 text-sm"><summary className="py-1">Case {c.id.slice(0, 8)} · {c.submitted_at && new Date(c.submitted_at).toLocaleDateString()}</summary>
          <ul className="mt-3 divide-y divide-slate-100 rounded-xl bg-slate-50/70 px-3 dark:divide-slate-800 dark:bg-slate-800/40">{c.questionnaire_snapshot?.map((q: any) => <li key={q.id} className="py-2"><span className="block text-xs font-semibold text-slate-500">{q.label_bn}</span>{Array.isArray(q.answer) ? q.answer.join(", ") : typeof q.answer === "object" && q.answer !== null ? JSON.stringify(q.answer) : String(q.answer ?? "")}</li>)}</ul>
          {c.practitioner_reviews?.map((r: any, i: number) => <p key={i} className="mt-1 text-xs">Note: {r.note}</p>)}
          <form action={addNote} className="form-row mt-3"><input type="hidden" name="case" value={c.id} /><input name="note" required placeholder="Clinical note" className={inp} /><SubmitButton className="btn">Add</SubmitButton></form></details>))}
        {!(cases as any[])?.length && <p className="empty">No assigned cases.</p>}</>)}
    </Shell>);
}
