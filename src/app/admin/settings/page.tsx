import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function save(fd: FormData) { "use server"; const s = await createClient(); for (const [k, v] of fd.entries()) if (k.startsWith("k_")) await s.from("website_settings").upsert({ key: k.slice(2), value: String(v) }); redirect("/admin/settings"); }
async function refund(fd: FormData) { "use server"; const s = await createClient(); const { error } = await s.rpc("request_refund", { p_payment: String(fd.get("payment")), p_amount: Number(fd.get("amount")), p_reason: String(fd.get("reason") || "") }); redirect("/admin/settings" + (error ? "?error=" + encodeURIComponent(error.message) : "")); }
async function setRefund(fd: FormData) { "use server"; const s = await createClient(); await s.from("refunds").update({ status: String(fd.get("status")) }).eq("id", String(fd.get("id"))); redirect("/admin/settings"); }
async function doneReq(fd: FormData) { "use server"; const s = await createClient(); await s.from("data_requests").update({ status: "done" }).eq("id", String(fd.get("id"))); redirect("/admin/settings"); }
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await createClient();
  const { data: ok } = await s.rpc("can_finance"); const { data: adm } = await s.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const [{ data: set }, { data: pays }, { data: refs }, { data: reqs }] = await Promise.all([s.from("website_settings").select("*"), s.from("payments").select("id,transaction_id,amount").eq("status", "verified"), s.from("refunds").select("*").order("created_at", { ascending: false }), adm ? s.from("data_requests").select("*").eq("status", "open") : Promise.resolve({ data: [] })]);
  return (<Shell title="Settings, Refunds, Data Requests">{error && <p className="mb-3 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
    {adm && <form action={save} className="mb-6 grid gap-2 rounded border p-3"><b>Website content</b>{set?.map((x) => <label key={x.key} className="text-xs">{x.key}<input name={`k_${x.key}`} defaultValue={x.value} className={inp} /></label>)}<button className="rounded bg-brand p-2 text-white">Save</button></form>}
    <form action={refund} className="mb-4 grid gap-2 rounded border p-3"><b>Request refund (records only; send the money via your provider)</b><select name="payment" className={inp}>{pays?.map((p) => <option key={p.id} value={p.id}>{p.transaction_id} · ৳{p.amount}</option>)}</select><input name="amount" type="number" step="0.01" required placeholder="Amount" className={inp} /><input name="reason" placeholder="Reason" className={inp} /><button className="rounded bg-brand p-2 text-white">Create</button></form>
    <ul className="space-y-2">{refs?.map((r) => <li key={r.id} className="rounded border p-2 text-sm">৳{r.amount} · {r.status} · {r.reason}<form action={setRefund} className="mt-1 flex gap-2"><input type="hidden" name="id" value={r.id} />{["approved", "rejected", "processed"].map((st) => <button key={st} name="status" value={st} className="rounded border px-2">{st}</button>)}</form></li>)}</ul>
    {adm && <><h2 className="mt-6 font-semibold">Open data requests</h2>{reqs?.map((r: any) => <form key={r.id} action={doneReq} className="my-1 flex justify-between rounded border p-2 text-sm"><span>{r.kind} · user {r.user_id.slice(0, 8)}</span><input type="hidden" name="id" value={r.id} /><button className="rounded border px-2">Mark done</button></form>)}</>}</Shell>);
}
