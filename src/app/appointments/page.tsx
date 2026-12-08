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
      <form action={request} className="mb-4 grid gap-2"><input type="datetime-local" name="when" required className={inp} />
        <select name="practitioner" className={inp}><option value="">Any verified practitioner</option>{pr?.map((p: any) => <option key={p.user_id} value={p.user_id}>{p.profiles?.full_name}</option>)}</select>
        <input name="reason" placeholder="Reason" className={inp} /><SubmitButton className="btn w-full">Request appointment</SubmitButton></form>
      <ul className="space-y-2">{list?.map((a) => <li key={a.id} className="flex justify-between card !p-3 text-sm"><span>{new Date(a.requested_at).toLocaleString()} · <b>{a.status}</b></span>
        {a.status === "requested" && <form action={cancel}><input type="hidden" name="id" value={a.id} /><SubmitButton className="btn-outline !px-3 !py-1">Cancel</SubmitButton></form>}</li>)}</ul>
    </Shell>);
}
