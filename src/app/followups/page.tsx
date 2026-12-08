import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function add(fd: FormData) {
  "use server";
  const s = await createClient(); const { data: { user } } = await s.auth.getUser();
  const due = String(fd.get("due") || "");
  await s.from("followups").insert({ case_id: String(fd.get("case")), practitioner_id: user!.id, note: String(fd.get("note")), due_at: due ? new Date(due).toISOString() : null });
  await flash("success", "Added successfully");
  redirect("/followups");
}
export default async function Page() {
  const s = await createClient(); const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: ok } = await s.rpc("is_verified_practitioner");
  const { data: cases } = ok ? await s.from("case_assignments").select("case_id") : { data: [] };
  const { data: fu } = await s.from("followups").select("*").order("created_at", { ascending: false });
  return (<Shell title="Follow-ups">
    {ok && <form action={add} className="card mb-6 grid gap-3"><select name="case" className={inp}>{cases?.map((c) => <option key={c.case_id} value={c.case_id}>Case {c.case_id.slice(0, 8)}</option>)}</select><input name="note" required placeholder="Follow-up note" className={inp} /><input type="datetime-local" name="due" className={inp} /><SubmitButton className="btn w-full">Add follow-up</SubmitButton></form>}
    <ul className="space-y-2">{fu?.map((f) => <li key={f.id} className="card text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><b>Case {f.case_id.slice(0, 8)}</b>{f.due_at && <span className="badge">Due {new Date(f.due_at).toLocaleString()}</span>}</div><p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-400">{f.note}</p></li>)}</ul></Shell>);
}
