import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Clock, Pencil, XCircle } from "lucide-react";
import { Shell } from "@/components/Shell";
import AdmissionSteps from "@/components/AdmissionSteps";
import PaymentForm, { type Method } from "@/components/PaymentForm";
import PayOnline from "@/components/PayOnline";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";

async function pay(fd: FormData): Promise<{ error?: string }> {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_payment", { p_invoice: String(fd.get("invoice")), p_method: String(fd.get("method")), p_sender: String(fd.get("sender")), p_txn: String(fd.get("txn")) });
  if (error) return { error: error.message.includes("duplicate") ? "This transaction ID was already submitted" : error.message };
  await flash("success", "Payment submitted for verification / পেমেন্ট যাচাইয়ের জন্য জমা হয়েছে");
  return {};
}
const COLORS: Record<string, string> = { bkash: "#e2136e", nagad: "#f6921e", rocket: "#8c3494", upay: "#0a9a4a", bank: "#1e3a8a", other: "#475569" };
const NAMES: Record<string, string> = { bkash: "bKash", nagad: "Nagad", rocket: "Rocket", upay: "Upay", bank: "Bank transfer", other: "Other" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const bn = (await siteLang()) === "bn", T = (b: string, e: string) => (bn ? b : e);
  const { data: a } = await supabase.from("admissions").select("id,course_id,status,rejection_reason,name_en,whatsapp,college_name,form_data,education_snapshot,profile_snapshot,created_at,courses(title,fee),invoices(id,amount,status)").eq("id", id).eq("student_id", user.id).maybeSingle();
  if (!a) notFound();
  const inv: any = Array.isArray(a.invoices) ? a.invoices[0] : a.invoices;
  const { data: pays } = inv ? await supabase.from("payments").select("id,method,transaction_id,sender_number,status,created_at").eq("invoice_id", inv.id).order("created_at", { ascending: false }) : { data: [] };
  const { data: st } = await supabase.from("website_settings").select("key,value").like("key", "pay_%");
  const val = (k: string) => st?.find((x) => x.key === k)?.value;
  const methods: Method[] = ["bkash", "nagad", "rocket", "upay"].filter((m) => val(`pay_number_${m}`)).map((m) => ({ id: m, label: NAMES[m], number: val(`pay_number_${m}`), color: COLORS[m], mobile: true }))
    .concat([{ id: "bank", label: NAMES.bank, number: val("pay_number_bank"), color: COLORS.bank, mobile: false }, { id: "other", label: NAMES.other, number: undefined, color: COLORS.other, mobile: false }]);
  const pending = pays?.find((p) => p.status === "pending"), rejected = pays?.filter((p) => p.status === "rejected") ?? [];
  const paid = inv?.status === "paid", approved = a.status === "approved", rejectedAdm = a.status === "rejected";
  const step = approved ? 4 : paid ? 3 : pending ? 3 : 2;
  const canEdit = a.status === "submitted" && !paid && !pending;
  const online = !!(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD);
  const course: any = a.courses;
  return (
    <Shell title={course?.title} subtitle={T("ভর্তির অবস্থা ও পেমেন্ট", "Admission status & payment")}>
      <p className="mb-4 text-sm"><Link className="link" href="/my/admissions">← {T("আমার সব ভর্তি", "All my admissions")}</Link></p>
      <AdmissionSteps current={step as 1 | 2 | 3 | 4} bn={bn} rejected={rejectedAdm} />

      {approved && <div className="card mb-4 border-l-4 !border-l-emerald-600"><p className="flex items-center gap-2 font-bold text-emerald-700"><CheckCircle2 size={20} />{T("অভিনন্দন! আপনার ভর্তি সম্পন্ন হয়েছে।", "Congratulations! You are enrolled.")}</p><Link href={`/learn/${a.course_id}`} className="btn mt-3 w-fit">{T("ক্লাস শুরু করুন", "Start learning")} →</Link></div>}
      {rejectedAdm && <div className="card mb-4 border-l-4 !border-l-red-600"><p className="flex items-center gap-2 font-bold text-red-700"><XCircle size={20} />{T("আবেদন গৃহীত হয়নি", "Application not accepted")}</p>{a.rejection_reason && <p className="mt-1 text-sm">{a.rejection_reason}</p>}<p className="muted mt-2 text-xs">{T("পেমেন্ট করে থাকলে সাপোর্টে যোগাযোগ করুন।", "If you paid, please contact support.")}</p></div>}
      {pending && !approved && <div className="card mb-4 border-l-4 !border-l-amber-500"><p className="flex items-center gap-2 font-bold text-amber-700"><Clock size={20} />{T("পেমেন্ট যাচাইয়ের অপেক্ষায়", "Payment is awaiting verification")}</p><p className="mt-1 text-sm">{NAMES[pending.method]} · {T("ট্রানজেকশন", "TrxID")} <b>{pending.transaction_id}</b> · ৳{inv?.amount}</p><p className="muted mt-1 text-xs">{T("সাধারণত অল্প সময়ের মধ্যে যাচাই হয়। যাচাই হলে নোটিফিকেশন পাবেন।", "Verification usually takes a short while. You will be notified.")}</p></div>}
      {paid && !approved && !rejectedAdm && <div className="card mb-4 border-l-4 !border-l-teal-600"><p className="flex items-center gap-2 font-bold text-teal-700"><CheckCircle2 size={20} />{T("পেমেন্ট যাচাই হয়েছে। অ্যাডমিনের চূড়ান্ত অনুমোদনের অপেক্ষা।", "Payment verified. Waiting for final admin approval.")}</p></div>}

      {a.status === "submitted" && !paid && !pending && inv && (
        <section className="card mb-6"><h2 className="section-title">{T("পেমেন্ট সম্পন্ন করুন", "Complete your payment")}</h2>
          {rejected.length > 0 && <p className="mb-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{T("আপনার আগের পেমেন্টটি যাচাই করা যায়নি (TrxID: ", "Your previous payment could not be verified (TrxID: ")}{rejected[0].transaction_id}{T("). সঠিক তথ্য দিয়ে আবার জমা দিন।", "). Please submit the correct details.")}</p>}
          <PaymentForm invoice={inv.id} amount={Number(inv.amount)} methods={methods} instructions={val("pay_instructions") ?? ""} bn={bn} action={pay} />
          {online && <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800"><p className="muted mb-1 text-xs">{T("অথবা অনলাইনে পেমেন্ট করুন", "Or pay online")}</p><PayOnline invoice={inv.id} /></div>}
        </section>)}

      <section className="card mb-6 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="section-title !mb-0">{T("আপনার আবেদন", "Your application")}</h2>{canEdit && <Link href={`/my/admissions/${id}/edit`} className="btn-outline btn-sm"><Pencil size={14} />{T("তথ্য সংশোধন", "Edit information")}</Link>}</div>
        <dl className="mt-3 grid gap-1.5 sm:grid-cols-2"><div><dt className="muted inline">{T("নাম: ", "Name: ")}</dt><dd className="inline font-semibold">{a.name_en}</dd></div><div><dt className="muted inline">WhatsApp: </dt><dd className="inline font-semibold">{a.whatsapp}</dd></div>
          <div><dt className="muted inline">{T("ফি: ", "Fee: ")}</dt><dd className="inline font-semibold">৳{inv?.amount}</dd></div><div><dt className="muted inline">{T("আবেদনের তারিখ: ", "Applied: ")}</dt><dd className="inline">{new Date(a.created_at).toLocaleDateString()}</dd></div>
          {Object.entries((a.profile_snapshot as any) ?? {}).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="muted inline">{k.replace(/_/g, " ")}: </dt><dd className="inline">{String(v)}</dd></div>)}</dl>
        {Array.isArray(a.education_snapshot) && a.education_snapshot.length > 0 && <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="muted"><th className="py-1 pr-2">{T("পরীক্ষা", "Exam")}</th><th className="pr-2">{T("প্রতিষ্ঠান", "Institute")}</th><th className="pr-2">{T("বোর্ড", "Board")}</th><th className="pr-2">{T("সাল", "Year")}</th><th>{T("ফলাফল", "Result")}</th></tr></thead><tbody>{a.education_snapshot.map((e: any, i: number) => <tr key={i} className="border-t border-slate-100 dark:border-slate-800"><td className="py-1 pr-2">{e.level}</td><td className="pr-2">{e.institute}</td><td className="pr-2">{e.board}</td><td className="pr-2">{e.year}</td><td>{e.gpa}</td></tr>)}</tbody></table></div>}
        {Object.keys((a.form_data as any) ?? {}).length > 0 && <dl className="mt-3 grid gap-1.5 border-t border-slate-100 pt-3 sm:grid-cols-2 dark:border-slate-800">{Object.entries((a.form_data as any)).map(([k, v]) => <div key={k}><dt className="muted inline">{k.replace(/_/g, " ")}: </dt><dd className="inline">{String(v)}</dd></div>)}</dl>}</section>

      {!!pays?.length && <section className="card text-sm"><h2 className="section-title">{T("পেমেন্ট ইতিহাস", "Payment history")}</h2><ul className="space-y-2">{pays.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/50"><span><b>{NAMES[p.method]}</b> · TrxID {p.transaction_id}<span className="muted block text-xs">{new Date(p.created_at).toLocaleString()}</span></span><span className={`badge ${p.status === "verified" || p.status === "approved" ? "!bg-emerald-100 !text-emerald-700" : p.status === "rejected" ? "!bg-red-100 !text-red-700" : "!bg-amber-100 !text-amber-700"}`}>{p.status}</span></li>)}</ul></section>}
    </Shell>);
}
