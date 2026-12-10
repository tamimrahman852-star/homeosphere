import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { Shell, inp } from "@/components/Shell";
import AdminTabs from "@/components/AdminTabs";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { rejectPayment, verifyPayment } from "./actions";
export const dynamic = "force-dynamic";
const STATUSES = ["pending", "verified", "rejected", "all"] as const;
const tone = (s: string) => (s === "verified" ? "!bg-emerald-100 !text-emerald-700" : s === "rejected" ? "!bg-red-100 !text-red-700" : "!bg-amber-100 !text-amber-700");
const NAME: Record<string, string> = { bkash: "bKash", nagad: "Nagad", rocket: "Rocket", upay: "Upay", bank: "Bank", other: "Other" };

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status! : "pending", q = (sp.q ?? "").trim().slice(0, 60);
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("can_finance");
  if (!ok) redirect("/dashboard");
  const [{ data: rows, error }, { data: counts }] = await Promise.all([supabase.rpc("finance_payments", { p_status: status, p_q: q || null, p_limit: 100 }), supabase.rpc("finance_payment_counts")]);
  const n = (s: string) => Number((counts as any[] | null)?.find((c) => c.status === s)?.n ?? 0);
  const total = n("pending") + n("verified") + n("rejected");
  const here = `/admin/payments?status=${status}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  return (
    <Shell title="Payment verification" subtitle="Check every transaction against your bKash / Nagad / bank statement, then verify or reject." wide>
      <AdminTabs active="payments" />
      {error && <p className="alert-error">{error.message}</p>}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STATUSES.map((s) => <Link key={s} href={`/admin/payments?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`${status === s ? "btn" : "btn-outline"} btn-sm capitalize`}>{s}{s !== "all" ? ` (${n(s)})` : ` (${total})`}</Link>)}
        <form className="ml-auto flex w-full gap-2 sm:w-auto" action="/admin/payments"><input type="hidden" name="status" value={status} />
          <input name="q" defaultValue={q} placeholder="TrxID, name, phone or course" className={`${inp} sm:w-64`} /><button className="btn-outline" aria-label="Search"><Search size={16} /></button></form>
      </div>

      <div className="space-y-3">{(rows as any[] | null)?.map((p) => (
        <article key={p.id} className={`card text-sm ${p.status === "pending" ? "border-l-4 !border-l-amber-500" : p.status === "verified" ? "border-l-4 !border-l-emerald-500" : "border-l-4 !border-l-red-500"}`}>
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><b className="text-base">{p.student_name}</b><span className="muted block text-xs">{p.whatsapp} · {p.course_title}</span></div>
            <div className="text-right"><b className="text-xl text-teal-700 dark:text-teal-300">৳{Number(p.amount)}</b><span className={`badge mt-1 block capitalize ${tone(p.status)}`}>{p.status}</span></div></div>
          <dl className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-4 dark:bg-slate-800/50">
            <div><dt className="muted">Method</dt><dd className="font-semibold">{NAME[p.method] ?? p.method}</dd></div>
            <div><dt className="muted">Sent from</dt><dd className="font-semibold">{p.sender_number}</dd></div>
            <div><dt className="muted">Transaction ID</dt><dd className="select-all font-mono text-sm font-bold">{p.transaction_id}</dd></div>
            <div><dt className="muted">Submitted</dt><dd className="font-semibold">{new Date(p.created_at).toLocaleString()}</dd></div></dl>
          {p.status === "rejected" && <p className="mt-2 text-red-700">Rejected: {p.rejection_reason}{p.reviewed_at && <span className="muted"> · {new Date(p.reviewed_at).toLocaleString()}</span>}</p>}
          {p.status === "verified" && <p className="mt-2 text-emerald-700">Verified{p.reviewed_at && ` · ${new Date(p.reviewed_at).toLocaleString()}`} · application: <b>{p.admission_status}</b></p>}
          {p.status === "pending" && (
            <div className="mt-3 flex flex-wrap items-start gap-2">
              <form action={verifyPayment}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><SubmitButton className="btn btn-ok">Verify payment</SubmitButton></form>
              <form action={rejectPayment} className="flex min-w-[260px] flex-1 gap-2"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} />
                <input name="reason" required minLength={3} maxLength={300} placeholder="Reason for rejection (student will see this)" className={inp} /><SubmitButton className="btn btn-danger">Reject</SubmitButton></form></div>)}
          <p className="mt-2 text-xs"><Link className="link" href={`/admin/admissions?q=${encodeURIComponent(p.student_name)}`}>View application →</Link></p>
        </article>))}
        {!rows?.length && <p className="empty">{status === "pending" ? "No payments are waiting for verification. 🎉" : "No payments found."}</p>}</div>
    </Shell>);
}
