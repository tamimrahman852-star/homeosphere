import { redirect } from "next/navigation";
import { finish } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function save(fd: FormData) { "use server"; const s = await createClient(); for (const [k, v] of fd.entries()) if (k.startsWith("k_")) await s.from("website_settings").upsert({ key: k.slice(2), value: String(v) }); redirect("/admin/settings"); }
async function refund(fd: FormData) { "use server"; const s = await createClient(); const { error } = await s.rpc("request_refund", { p_payment: String(fd.get("payment")), p_amount: Number(fd.get("amount")), p_reason: String(fd.get("reason") || "") }); return finish("/admin/settings", error, "Done successfully"); }
async function setRefund(fd: FormData) { "use server"; const s = await createClient(); await s.from("refunds").update({ status: String(fd.get("status")) }).eq("id", String(fd.get("id"))); redirect("/admin/settings"); }
async function doneReq(fd: FormData) { "use server"; const s = await createClient(); await s.from("data_requests").update({ status: "done" }).eq("id", String(fd.get("id"))); redirect("/admin/settings"); }
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await createClient();
  const { data: ok } = await s.rpc("can_finance"); const { data: adm } = await s.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const { data: pending } = await s.from("payments").select("id,method,sender_number,transaction_id,amount").eq("status", "pending");
  const [{ data: set }, { data: pays }, { data: refs }, { data: reqs }] = await Promise.all([s.from("website_settings").select("*"), s.from("payments").select("id,transaction_id,amount").eq("status", "verified"), s.from("refunds").select("*").order("created_at", { ascending: false }), adm ? s.from("data_requests").select("*").eq("status", "open") : Promise.resolve({ data: [] })]);
  return (<Shell title="Settings, Refunds, Data Requests">{error && <p className="alert-error">{error}</p>}
    <a href="/admin/payments" className="card card-hover my-3 block text-sm font-semibold">Pending payments are now verified in the Payments section →</a>
    {adm && <form action={save} className="mb-6 grid gap-2 card !p-3"><b>Website content</b>{set?.map((x) => <label key={x.key} className="grid gap-1 text-xs font-semibold text-slate-500">{x.key}<input name={`k_${x.key}`} defaultValue={x.value} className={inp} /></label>)}<SubmitButton className="btn w-full">Save</SubmitButton></form>}
    <form action={refund} className="mb-4 grid gap-2 card !p-3"><b>Request refund (records only; send the money via your provider)</b><select name="payment" className={inp}>{pays?.map((p) => <option key={p.id} value={p.id}>{p.transaction_id} · ৳{p.amount}</option>)}</select><input name="amount" type="number" step="0.01" required placeholder="Amount" className={inp} /><input name="reason" placeholder="Reason" className={inp} /><SubmitButton className="btn w-full">Create</SubmitButton></form>
    <ul className="space-y-2">{refs?.map((r) => <li key={r.id} className="card !p-3 text-sm">৳{r.amount} · {r.status} · {r.reason}<form action={setRefund} className="mt-3 flex flex-wrap gap-2"><input type="hidden" name="id" value={r.id} />{["approved", "rejected", "processed"].map((st) => <SubmitButton key={st} name="status" value={st} className="btn-outline btn-sm capitalize">{st}</SubmitButton>)}</form></li>)}</ul>
    {adm && <><h2 className="h2">Open data requests</h2>{reqs?.map((r: any) => <form key={r.id} action={doneReq} className="card my-2 flex items-center justify-between gap-3 !p-3.5 text-sm"><span className="min-w-0">{r.kind} · user {r.user_id.slice(0, 8)}</span><input type="hidden" name="id" value={r.id} /><SubmitButton className="btn-outline btn-sm">Mark done</SubmitButton></form>)}</>}</Shell>);
}
