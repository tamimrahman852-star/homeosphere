import Link from "next/link";
import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";

async function request(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const when = new Date(String(fd.get("when")));
  if (isNaN(+when) || when < new Date()) { await flash("error", "Choose a future date and time"); redirect("/appointments"); }
  const doc = String(fd.get("practitioner") ?? "");
  const { error } = await supabase.from("appointments").insert({ patient_id: user.id, requested_at: when.toISOString(), reason: String(fd.get("reason") || "").slice(0, 500), practitioner_id: doc || null });
  await flash(error ? "error" : "success", error ? error.message : "Appointment requested / অ্যাপয়েন্টমেন্ট চাওয়া হয়েছে");
  redirect("/appointments");
}
async function setStatus(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const status = String(fd.get("status"));
  if (!["cancelled", "confirmed", "completed"].includes(status)) redirect("/appointments");
  const { error } = await supabase.from("appointments").update({ status }).eq("id", String(fd.get("id")));
  await flash(error ? "error" : "success", error ? error.message : `Appointment ${status}`);
  redirect("/appointments");
}
const Btn = ({ id, status, label, cls }: { id: string; status: string; label: string; cls: string }) => (
  <form action={setStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} /><SubmitButton className={`${cls} btn-sm`}>{label}</SubmitButton></form>);

export default async function Page({ searchParams }: { searchParams: Promise<{ doctor?: string }> }) {
  const { doctor } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const bn = (await siteLang()) === "bn", T = (b: string, e: string) => (bn ? b : e);
  const { data: list } = await supabase.from("appointments").select("id,patient_id,practitioner_id,requested_at,status,reason").or(`patient_id.eq.${user.id},practitioner_id.eq.${user.id}`).order("requested_at", { ascending: false });
  const { data: docs } = await supabase.rpc("list_doctors");
  const ids = [...new Set((list ?? []).flatMap((a) => [a.patient_id, a.practitioner_id]).filter(Boolean))] as string[];
  const { data: names } = ids.length ? await supabase.from("profiles").select("id,full_name").in("id", ids) : { data: [] };
  const nm = (id: string | null) => names?.find((n) => n.id === id)?.full_name ?? (id ? "—" : T("যেকোনো ডাক্তার", "Any practitioner"));
  const { data: linked } = list?.length ? await supabase.from("patient_cases").select("id,appointment_id").in("appointment_id", list.map((a) => a.id)) : { data: [] };
  const mineAsDoctor = (list ?? []).filter((a) => a.practitioner_id === user.id), mineAsPatient = (list ?? []).filter((a) => a.patient_id === user.id);
  const caseOf = (id: string) => linked?.find((l) => l.appointment_id === id)?.id;
  const when = (s: string) => new Date(s).toLocaleString(bn ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  return (
    <Shell title={T("অ্যাপয়েন্টমেন্ট", "Appointments")}>
      {mineAsDoctor.length > 0 && (<>
        <h2 className="section-title">{T("আমার কাছে আসা অনুরোধ", "Requests to me (as practitioner)")}</h2>
        <ul className="mb-6 space-y-2">{mineAsDoctor.map((a) => (
          <li key={a.id} className="card !p-3.5 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span><b>{nm(a.patient_id)}</b> · {when(a.requested_at)}</span><span className="badge">{a.status}</span></div>
            {a.reason && <p className="muted mt-1">{a.reason}</p>}
            <div className="mt-2 flex flex-wrap gap-2">{caseOf(a.id) && <Link className="btn-outline btn-sm" href={`/cases/${caseOf(a.id)}`}>{T("কেস দেখুন", "Open case")}</Link>}
              {a.status === "requested" && <><Btn id={a.id} status="confirmed" label={T("নিশ্চিত করুন", "Confirm")} cls="btn btn-ok" /><Btn id={a.id} status="cancelled" label={T("বাতিল", "Decline")} cls="btn btn-danger" /></>}
              {a.status === "confirmed" && <Btn id={a.id} status="completed" label={T("সম্পন্ন", "Mark completed")} cls="btn-outline" />}</div></li>))}</ul></>)}
      <h2 className="section-title">{T("অ্যাপয়েন্টমেন্ট নিন", "Book an appointment")}</h2>
      <form action={request} className="card mb-6 grid gap-3">
        <label className="grid gap-1 text-sm font-medium">{T("তারিখ ও সময়", "Date & time")}<input type="datetime-local" name="when" required className={inp} /></label>
        <label className="grid gap-1 text-sm font-medium">{T("ডাক্তার", "Doctor")}<select name="practitioner" defaultValue={doctor ?? ""} className={inp}><option value="">{T("যেকোনো যাচাইকৃত ডাক্তার", "Any verified practitioner")}</option>{(docs as any[] | null)?.map((p) => <option key={p.user_id} value={p.user_id}>{p.full_name}{p.qualification ? ` — ${p.qualification}` : ""}</option>)}</select></label>
        <input name="reason" maxLength={500} placeholder={T("কারণ", "Reason")} className={inp} /><SubmitButton className="btn w-full">{T("অনুরোধ পাঠান", "Request appointment")}</SubmitButton>
        <p className="muted text-xs">{T("কেস ডাক্তারকে দেখাতে চাইলে ", "To have a doctor review your case, ")}<Link className="link" href="/cases">{T("আমার কেস", "open My cases")}</Link></p></form>
      {mineAsPatient.length > 0 && <h2 className="section-title">{T("আমার অ্যাপয়েন্টমেন্ট", "My appointments")}</h2>}
      <ul className="space-y-2">{mineAsPatient.map((a) => (
        <li key={a.id} className="card flex flex-wrap items-center justify-between gap-3 !p-3.5 text-sm"><span className="min-w-0"><span className="block font-semibold">{when(a.requested_at)}</span><span className="muted block">{T("ডা. ", "Dr. ")}{nm(a.practitioner_id)}</span><span className="badge mt-1">{a.status}</span></span>
          <span className="flex gap-2">{caseOf(a.id) && <Link className="btn-outline btn-sm" href={`/cases/${caseOf(a.id)}`}>{T("কেস", "Case")}</Link>}{["requested", "confirmed"].includes(a.status) && <Btn id={a.id} status="cancelled" label={T("বাতিল", "Cancel")} cls="btn-outline" />}</span></li>))}
        {!mineAsPatient.length && !mineAsDoctor.length && <li className="empty">{T("কোনো অ্যাপয়েন্টমেন্ট নেই।", "No appointments yet.")}</li>}</ul>
    </Shell>);
}
