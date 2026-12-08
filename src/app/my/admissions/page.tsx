import { redirect } from "next/navigation";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
import PayOnline from "@/components/PayOnline";
export const dynamic = "force-dynamic";
async function pay(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_payment", { p_invoice: String(fd.get("invoice")), p_method: String(fd.get("method")), p_sender: String(fd.get("sender")), p_txn: String(fd.get("txn")) });
  redirect("/my/admissions" + (error ? "?error=" + encodeURIComponent(error.message.includes("duplicate") ? "This transaction ID was already submitted" : error.message) : ""));
}
async function invite(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invite", { p_group: String(fd.get("group")) });
  if (!data) redirect("/my/admissions?error=" + encodeURIComponent("Not authorised for this group"));
  redirect(data);
}
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: adms } = await supabase.from("admissions").select("id,status,rejection_reason,courses(title),invoices(id,amount,status)").eq("student_id", user.id).order("created_at", { ascending: false });
  const { data: pays } = await supabase.from("payments").select("invoice_id,method,transaction_id,status").eq("user_id", user.id);
  const { data: groups } = await supabase.rpc("my_groups");
  const { data: st } = await supabase.from("website_settings").select("key,value").like("key", "pay_%");
  const num = (m: string) => st?.find((x) => x.key === `pay_number_${m}`)?.value;
  const instr = st?.find((x) => x.key === "pay_instructions")?.value;
  return (
    <Shell title="My Admissions">
      {error && <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="space-y-4">{adms?.map((a: any) => { const inv = Array.isArray(a.invoices) ? a.invoices[0] : a.invoices; const mine = pays?.filter((p) => p.invoice_id === inv?.id) ?? []; const pending = mine.some((p) => p.status === "pending");
        return (<div key={a.id} className="card !p-3 text-sm"><b>{a.courses?.title}</b> — admission: <b>{a.status}</b>{a.rejection_reason && ` (${a.rejection_reason})`}
          <p>Invoice ৳{inv?.amount}: <b>{inv?.status}</b></p>
          {mine.map((p, i) => <p key={i} className="text-xs">{p.method} {p.transaction_id}: {p.status}</p>)}
          {inv?.status === "unpaid" && !pending && (
            <><div className="rounded bg-slate-50 p-2 text-xs text-slate-900"><p>{instr}</p>{["bkash", "nagad", "rocket", "upay"].map((m) => num(m) && <p key={m}><b>{m}</b>: {num(m)} (Send Money)</p>)}</div><PayOnline invoice={inv.id} /><form action={pay} className="mt-2 grid gap-2"><input type="hidden" name="invoice" value={inv.id} />
              <select name="method" className={inp}><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option><option value="upay">Upay</option><option value="bank">Bank transfer</option><option value="other">Other</option></select>
              <input name="sender" required placeholder="Sender number / account" className={inp} /><input name="txn" required placeholder="Transaction ID" className={inp} />
              <SubmitButton className="btn w-full">Submit payment for verification</SubmitButton></form></>)}
          {pending && <p className="mt-1 text-amber-600">Payment awaiting verification.</p>}</div>); })}
        {!adms?.length && <p className="text-slate-500">No applications yet.</p>}</div>
      {!!groups?.length && <><h2 className="mt-6 font-semibold">WhatsApp class groups</h2>
        {groups.map((g: any) => <form key={g.id} action={invite} className="mt-2 card !p-3 text-sm"><input type="hidden" name="group" value={g.id} /><b>{g.name}</b> ({g.course_title})<p>{g.description}</p><SubmitButton className="mt-1 btn !from-green-600 !to-green-700 !py-1">Join group</SubmitButton></form>)}
        <p className="mt-2 text-xs text-slate-500">Note: WhatsApp invite links cannot automatically verify actual group membership.</p></>}
    </Shell>);
}
