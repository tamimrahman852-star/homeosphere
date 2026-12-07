import { redirect } from "next/navigation";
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
  redirect("/appointments");
}
async function cancel(fd: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.from("appointments").update({ status: "cancelled" }).eq("id", String(fd.get("id")));
  redirect("/appointments");
}
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: list } = await supabase.from("appointments").select("*").order("requested_at", { ascending: false });
  const { data: pr } = await supabase.from("practitioner_profiles").select("user_id,profiles(full_name)").eq("verification_status", "verified");
  return (
    <Shell title="Appointments">
      <form action={request} className="mb-4 grid gap-2"><input type="datetime-local" name="when" required className={inp} />
        <select name="practitioner" className={inp}><option value="">Any verified practitioner</option>{pr?.map((p: any) => <option key={p.user_id} value={p.user_id}>{p.profiles?.full_name}</option>)}</select>
        <input name="reason" placeholder="Reason" className={inp} /><button className="rounded bg-brand p-2 text-white">Request appointment</button></form>
      <ul className="space-y-2">{list?.map((a) => <li key={a.id} className="flex justify-between rounded border p-2 text-sm"><span>{new Date(a.requested_at).toLocaleString()} · <b>{a.status}</b></span>
        {a.status === "requested" && <form action={cancel}><input type="hidden" name="id" value={a.id} /><button className="rounded border px-2">Cancel</button></form>}</li>)}</ul>
    </Shell>);
}
