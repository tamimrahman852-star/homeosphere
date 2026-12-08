import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function request(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const when = new Date(String(fd.get("when")));
  if (isNaN(+when) || when < new Date()) redirect("/appointments");
  await supabase.from("appointments").insert({ patient_id: user.id, requested_at: when.toISOString(), reason: String(fd.get("reason") || ""), practitioner_id: String(fd.get("practitioner")) || null });
  await flash("success", "Appointment requested");
  redirect("/appointments");
}
async function cancel(fd: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.from("appointments").update({ status: "cancelled" }).eq("id", String(fd.get("id")));
  await flash("success", "Cancelled");
  redirect("/appointments");
}
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: list } = await supabase.from("appointments").select("*").or(`patient_id.eq.${user.id},practitioner_id.eq.${user.id}`).order("requested_at", { ascending: false });
  const { data: pr } = await supabase.from("practitioner_profiles").select("user_id,profiles!user_id(full_name)").eq("verification_status", "verified");
  return (
    <Shell title="Appointments">
      <form action={request} className="card mb-6 grid gap-3"><input type="datetime-local" name="when" required className={inp} />
        <select name="practitioner" className={inp}><option value="">Any verified practitioner</option>{pr?.map((p: any) => <option key={p.user_id} value={p.user_id}>{p.profiles?.full_name}</option>)}</select>
        <input name="reason" placeholder="Reason" className={inp} /><SubmitButton className="btn w-full">Request appointment</SubmitButton></form>
      <ul className="space-y-2">{list?.map((a) => <li key={a.id} className="card flex items-center justify-between gap-3 !p-3.5 text-sm"><span className="min-w-0"><span className="block font-semibold">{new Date(a.requested_at).toLocaleString()}</span><span className="badge mt-1">{a.status}</span></span>
        {a.status === "requested" && <form action={cancel} className="shrink-0"><input type="hidden" name="id" value={a.id} /><SubmitButton className="btn-outline btn-sm">Cancel</SubmitButton></form>}</li>)}</ul>
    </Shell>);
}
