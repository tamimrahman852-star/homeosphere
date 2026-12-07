import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function save(fd: FormData) { "use server"; const s = await createClient(); for (const [k, v] of fd.entries()) if (k.startsWith("k_")) await s.from("website_settings").upsert({ key: k.slice(2), value: String(v) }); redirect("/admin/settings"); }
async function refund(fd: FormData) { "use server"; const s = await createClient(); const { error } = await s.rpc("request_refund", { p_payment: String(fd.get("payment")), p_amount: Number(fd.get("amount")), p_reason: String(fd.get("reason") || "") }); redirect("/admin/settings" + (error ? "?error=" + encodeURIComponent(error.message) : "")); }
async function setRefund(fd: FormData) { "use server"; const s = await createClient(); await s.from("refunds").update({ status: String(fd.get("status")) }).eq("id", String(fd.get("id"))); redirect("/admin/settings"); }
async function doneReq(fd: FormData) { "use server"; const s = await createClient(); await s.from("data_requests").update({ status: "done" }).eq("id", String(fd.get("id"))); redirect("/admin/settings"); }
async function review(fd: FormData) { "use server"; const s = await createClient(); const { error } = await s.rpc("review_payment", { p_payment: String(fd.get("id")), p_ok: fd.get("ok") === "1" }); redirect("/admin/settings" + (error ? "?error=" + encodeURIComponent(error.message) : "")); }
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await createClient();
  const { data: ok } = await s.rpc("can_finance"); const { data: adm } = await s.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const [{ data: set }, { data: pays }, { data: refs }, { data: reqs }] = await Promise.all([s.from("website_settings").select("*"), s.from("payments").select("id,transaction_id,amount").eq("status", "verified"), s.from("refunds").select("*").order("created_at", { ascending: false }), adm ? s.from("data_requests").select("*").eq("status", "open") : Promise.resolve({ data: [] })]);
  const { data: pending } = await s.from("payments").select("id,method,sender_number,transaction_id,amount").eq("status", "pending");
  return (<Shell title="Settings, Refunds, Data Requests">{error && <p className="alert alert-error mb-3">{error}</p>}
    {adm && <form action={save} className="card mb-6 grid gap-2"><b>Website content</b>{set?.map((x) => <label key={x.key} className="text-xs">{x.key}<input name={`k_${x.key}`} defaultValue={x.value} className={inp} /></label>)}<button className="btn btn-primary">Save</button></form>}
    <h2 className="section-title">Pending payments</h2>{pending?.map((p) => <form key={p.id} action={review} className="card my-2 flex flex-wrap gap-2 text-sm"><input type="hidden" name="id" value={p.id} /><span>{p.method} · {p.sender_number} · txn {p.transaction_id} · ৳{p.amount}</span><button name="ok" value="1" className="btn btn-ok btn-sm">Verify</button><button name="ok" value="0" className="btn btn-danger btn-sm">Reject</button></form>)}{!pending?.length && <p className="muted mb-3 text-sm">None.</p>}
    <form action={refund} className="card mb-4 grid gap-2"><b>Request refund (records only; send the money via your provider)</b><select name="payment" className={inp}>{pays?.map((p) => <option key={p.id} value={p.id}>{p.transaction_id} · ৳{p.amount}</option>)}</select><input name="amount" type="number" step="0.01" required placeholder="Amount" className={inp} /><input name="reason" placeholder="Reason" className={inp} /><button className="btn btn-primary">Create</button></form>
    <ul className="space-y-2">{refs?.map((r) => <li key={r.id} className="card text-sm">৳{r.amount} · {r.status} · {r.reason}<form action={setRefund} className="mt-1 flex gap-2"><input type="hidden" name="id" value={r.id} />{["approved", "rejected", "processed"].map((st) => <button key={st} name="status" value={st} className="btn btn-ghost btn-sm">{st}</button>)}</form></li>)}</ul>
    {adm && <><h2 className="section-title">Open data requests</h2>{reqs?.map((r: any) => <form key={r.id} action={doneReq} className="card my-1 flex justify-between text-sm"><span>{r.kind} · user {r.user_id.slice(0, 8)}</span><input type="hidden" name="id" value={r.id} /><button className="btn btn-ghost btn-sm">Mark done</button></form>)}</>}</Shell>);
}
