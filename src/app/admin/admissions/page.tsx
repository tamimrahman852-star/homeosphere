import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { Shell, inp } from "@/components/Shell";
import AdminTabs from "@/components/AdminTabs";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { approveApplication, rejectApplication } from "./actions";
export const dynamic = "force-dynamic";
const STATUSES = ["submitted", "approved", "rejected", "all"] as const;
const LABEL: Record<string, string> = { submitted: "Pending", approved: "Approved", rejected: "Rejected", all: "All" };
const tone = (s: string) => (s === "approved" ? "!bg-emerald-100 !text-emerald-700" : s === "rejected" ? "!bg-red-100 !text-red-700" : "!bg-amber-100 !text-amber-700");

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; course?: string; q?: string }> }) {
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status! : "submitted", course = sp.course ?? "", q = (sp.q ?? "").trim().slice(0, 60);
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/dashboard");
  let query = supabase.from("admissions").select("id,status,name_en,whatsapp,college_name,form_data,education_snapshot,profile_snapshot,rejection_reason,created_at,course_id,courses(title),invoices(id,amount,status,payments(id,method,transaction_id,status))").order("created_at", { ascending: false }).limit(150);
  if (status !== "all") query = query.eq("status", status);
  if (/^[0-9a-f-]{36}$/i.test(course)) query = query.eq("course_id", course);
  if (q) query = query.or(`name_en.ilike.%${q.replace(/[,()%]/g, " ")}%,whatsapp.ilike.%${q.replace(/[,()%]/g, " ")}%`);
  const [{ data: rows, error }, { data: courses }, { data: all }] = await Promise.all([query, supabase.from("courses").select("id,title").order("title"), supabase.from("admissions").select("status")]);
  const cnt = (s: string) => (all ?? []).filter((a) => s === "all" || a.status === s).length;
  const qs = (o: Record<string, string>) => { const p = new URLSearchParams({ status, ...(course ? { course } : {}), ...(q ? { q } : {}), ...o }); return `/admin/admissions?${p}`; };
  const here = qs({});
  return (
    <Shell title="Applications" subtitle="Review student applications. Approval needs a verified payment and enrols the student." wide>
      <AdminTabs active="applications" />
      {error && <p className="alert-error">{error.message}</p>}
      <div className="mb-4 flex flex-wrap items-center gap-2">{STATUSES.map((s) => <Link key={s} href={qs({ status: s })} className={`${status === s ? "btn" : "btn-outline"} btn-sm`}>{LABEL[s]} ({cnt(s)})</Link>)}</div>
      <form action="/admin/admissions" className="mb-5 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><input type="hidden" name="status" value={status} />
        <select name="course" defaultValue={course} className={inp}><option value="">All courses</option>{courses?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        <input name="q" defaultValue={q} placeholder="Student name or phone" className={inp} /><button className="btn-outline"><Search size={16} />Filter</button></form>

      <div className="space-y-3">{(rows as any[] | null)?.map((a) => {
        const inv = Array.isArray(a.invoices) ? a.invoices[0] : a.invoices, pays: any[] = inv?.payments ?? [], pend = pays.find((p) => p.status === "pending"), paid = inv?.status === "paid";
        return (
          <article key={a.id} className="card text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><b className="text-base">{a.name_en}</b><span className="muted block text-xs">{a.whatsapp} · {a.courses?.title} · applied {new Date(a.created_at).toLocaleDateString()}</span></div>
              <span className="flex flex-wrap gap-1.5"><span className={`badge ${tone(a.status)}`}>{LABEL[a.status] ?? a.status}</span><span className={`badge ${paid ? "!bg-emerald-100 !text-emerald-700" : pend ? "!bg-amber-100 !text-amber-700" : ""}`}>{paid ? "Paid" : pend ? "Payment awaiting verification" : `Unpaid ৳${inv?.amount}`}</span></span></div>
            <details className="mt-2"><summary className="link cursor-pointer text-xs">Full application &amp; academic information</summary>
              <dl className="mt-2 grid gap-1 text-xs sm:grid-cols-2">{a.college_name && <div><dt className="muted inline">current institute: </dt><dd className="inline">{a.college_name}</dd></div>}{Object.entries(a.profile_snapshot ?? {}).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="muted inline">{k.replace(/_/g, " ")}: </dt><dd className="inline">{String(v)}</dd></div>)}{Object.entries(a.form_data ?? {}).map(([k, v]) => <div key={k}><dt className="muted inline">{k.replace(/_/g, " ")}: </dt><dd className="inline">{String(v)}</dd></div>)}</dl>
              {Array.isArray(a.education_snapshot) && <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="muted"><th>Exam</th><th>Institute</th><th>Board</th><th>Group</th><th>Year</th><th>Result</th></tr></thead><tbody>{a.education_snapshot.map((e: any, i: number) => <tr key={i} className="border-t border-slate-100 dark:border-slate-800"><td className="py-1">{e.level}</td><td>{e.institute}</td><td>{e.board}</td><td>{e.group}</td><td>{e.year}</td><td>{e.gpa}</td></tr>)}</tbody></table></div>}</details>
            {a.status === "rejected" && <p className="mt-2 text-red-700">Rejected: {a.rejection_reason}</p>}
            {pend && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs dark:bg-amber-900/20">Payment is waiting for verification. <Link className="link font-semibold" href={`/admin/payments?status=pending&q=${encodeURIComponent(pend.transaction_id)}`}>Open in Payments →</Link></p>}
            {a.status === "submitted" && (
              <div className="mt-3 flex flex-wrap items-start gap-2">
                <form action={approveApplication}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="back" value={here} /><SubmitButton className="btn btn-ok" disabled={!paid}>Approve &amp; enrol</SubmitButton></form>
                {!paid && <span className="muted self-center text-xs">Approval needs a verified payment.</span>}
                <form action={rejectApplication} className="flex min-w-[260px] flex-1 gap-2"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="back" value={here} /><input name="reason" required minLength={3} maxLength={300} placeholder="Reason for rejection" className={inp} /><SubmitButton className="btn btn-danger">Reject</SubmitButton></form></div>)}
          </article>); })}
        {!rows?.length && <p className="empty">No applications found.</p>}</div>
    </Shell>);
}
