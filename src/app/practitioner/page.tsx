import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function apply(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  await supabase.from("practitioner_profiles").upsert({ user_id: user.id, qualification: String(fd.get("qualification")), registration_no: String(fd.get("registration_no") || ""), bio: String(fd.get("bio") || "") });
  await flash("success", "Submitted for verification");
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
  const { data: cases } = ok ? await supabase.from("patient_cases").select("id,submitted_at,questionnaire_snapshot,practitioner_reviews(note)").neq("status", "draft") : { data: [] };
  return (
    <Shell title="Practitioner Portal">
      {!me ? (
        <form action={apply} className="grid gap-2"><p className="text-sm">Submit your qualification. You are shown as verified only after admin verification.</p>
          <input name="qualification" required placeholder="Qualification" className={inp} /><input name="registration_no" placeholder="Registration no." className={inp} /><textarea name="bio" placeholder="Bio" className={inp} />
          <SubmitButton className="btn w-full">Submit for verification</SubmitButton></form>
      ) : <p className="mb-3 text-sm">Status: <b>{me.verification_status}</b></p>}
      {ok && (<><h2 className="font-semibold">Assigned cases</h2>
        {(cases as any[])?.map((c) => (<details key={c.id} className="my-2 card !p-3 text-sm"><summary>Case {c.id.slice(0, 8)} · {c.submitted_at && new Date(c.submitted_at).toLocaleDateString()}</summary>
          <ul className="mt-2">{c.questionnaire_snapshot?.map((q: any) => <li key={q.id}>{q.label_bn}: {JSON.stringify(q.answer)}</li>)}</ul>
          {c.practitioner_reviews?.map((r: any, i: number) => <p key={i} className="mt-1 text-xs">Note: {r.note}</p>)}
          <form action={addNote} className="mt-2 flex gap-2"><input type="hidden" name="case" value={c.id} /><input name="note" required placeholder="Clinical note" className={inp} /><SubmitButton className="btn !py-1.5">Add</SubmitButton></form></details>))}
        {!(cases as any[])?.length && <p className="text-sm text-slate-500">No assigned cases.</p>}</>)}
    </Shell>);
}
