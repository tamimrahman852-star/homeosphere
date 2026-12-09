import Link from "next/link";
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
  const { data: adms } = await supabase.from("admissions").select("id,course_id,status,rejection_reason,courses(title),invoices(id,amount,status)").eq("student_id", user.id).order("created_at", { ascending: false });
  const { data: pays } = await supabase.from("payments").select("invoice_id,method,transaction_id,status").eq("user_id", user.id);
  const { data: groups } = await supabase.rpc("my_groups");
  const { data: st } = await supabase.from("website_settings").select("key,value").like("key", "pay_%");
  const num = (m: string) => st?.find((x) => x.key === `pay_number_${m}`)?.value;
  const instr = st?.find((x) => x.key === "pay_instructions")?.value;
  return (
    <Shell title="My Admissions">
      {error && <p className="alert-error">{error}</p>}
      <div className="space-y-4">{adms?.map((a: any) => { const inv = Array.isArray(a.invoices) ? a.invoices[0] : a.invoices; const mine = pays?.filter((p) => p.invoice_id === inv?.id) ?? []; const pending = mine.some((p) => p.status === "pending");
        return (<div key={a.id} className="card text-sm"><div className="mb-2 flex items-start justify-between gap-3"><b className="text-base leading-snug">{a.courses?.title}</b><span className="badge">{a.status}</span></div>
          <ol className="mb-3 grid grid-cols-4 gap-1 text-center text-[11px] leading-tight">{[["Applied", true], ["Payment", inv?.status === "paid"], ["Verified", a.status === "approved"], ["Enrolled", a.status === "approved"]].map(([l, done], i) => <li key={i} className={`rounded-lg px-1 py-1.5 font-semibold ${a.status === "rejected" && i > 0 ? "bg-red-50 text-red-600 dark:bg-red-900/20" : done ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-slate-800"}`}>{done ? "✓ " : ""}{l as string}</li>)}</ol>
          {a.status === "approved" && <Link href={`/learn/${a.course_id}`} className="btn btn-sm mb-2 w-fit">Start learning →</Link>}{a.rejection_reason && ` (${a.rejection_reason})`}
          <p>Invoice ৳{inv?.amount}: <b>{inv?.status}</b></p>
          {mine.map((p, i) => <p key={i} className="text-xs">{p.method} {p.transaction_id}: {p.status}</p>)}
          {inv?.status === "unpaid" && !pending && (
            <><div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 dark:bg-slate-800/60 dark:text-slate-200"><p>{instr}</p>{["bkash", "nagad", "rocket", "upay"].map((m) => num(m) && <p key={m}><b>{m}</b>: {num(m)} (Send Money)</p>)}</div><PayOnline invoice={inv.id} /><form action={pay} className="mt-3 grid gap-2"><input type="hidden" name="invoice" value={inv.id} />
              <select name="method" className={inp}><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option><option value="upay">Upay</option><option value="bank">Bank transfer</option><option value="other">Other</option></select>
              <input name="sender" required placeholder="Sender number / account" className={inp} /><input name="txn" required placeholder="Transaction ID" className={inp} />
              <SubmitButton className="btn w-full">Submit payment for verification</SubmitButton></form></>)}
          {pending && <p className="mt-1 text-amber-600">Payment awaiting verification.</p>}</div>); })}
        {!adms?.length && <p className="empty">No applications yet.</p>}</div>
      {!!groups?.length && <><h2 className="h2">WhatsApp class groups</h2>
        {groups.map((g: any) => <form key={g.id} action={invite} className="card mt-3 text-sm"><input type="hidden" name="group" value={g.id} /><b>{g.name}</b> ({g.course_title})<p>{g.description}</p><SubmitButton className="btn btn-ok mt-3 w-full sm:w-auto">Join group</SubmitButton></form>)}
        <p className="mt-2 text-xs text-slate-500">Note: WhatsApp invite links cannot automatically verify actual group membership.</p></>}
    </Shell>);
}
