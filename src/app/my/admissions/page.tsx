import Link from "next/link";
import { redirect } from "next/navigation";
import SubmitButton from "@/components/SubmitButton";
import AdmissionSteps from "@/components/AdmissionSteps";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";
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
  const bn = (await siteLang()) === "bn", T = (b: string, e: string) => (bn ? b : e);
  const { data: adms } = await supabase.from("admissions").select("id,course_id,status,rejection_reason,created_at,courses(title),invoices(id,amount,status)").eq("student_id", user.id).order("created_at", { ascending: false });
  const { data: pays } = await supabase.from("payments").select("invoice_id,status").eq("user_id", user.id);
  const { data: groups } = await supabase.rpc("my_groups");
  return (
    <Shell title={T("আমার ভর্তি", "My admissions")} subtitle={T("আবেদন, পেমেন্ট ও ভর্তির অবস্থা", "Applications, payments and enrolment status")}>
      {error && <p className="alert-error">{error}</p>}
      <div className="space-y-4">{adms?.map((a: any) => {
        const inv = Array.isArray(a.invoices) ? a.invoices[0] : a.invoices, pending = pays?.some((p) => p.invoice_id === inv?.id && p.status === "pending");
        const step = a.status === "approved" ? 4 : inv?.status === "paid" || pending ? 3 : 2;
        const cta = a.status === "approved" ? [T("ক্লাস শুরু করুন", "Start learning"), `/learn/${a.course_id}`] : a.status === "rejected" ? [T("বিস্তারিত", "View details"), `/my/admissions/${a.id}`] : inv?.status === "unpaid" && !pending ? [T("পেমেন্ট করুন", "Pay now"), `/my/admissions/${a.id}`] : [T("অবস্থা দেখুন", "View status"), `/my/admissions/${a.id}`];
        return (
          <div key={a.id} className="card text-sm"><div className="mb-3 flex flex-wrap items-start justify-between gap-2"><b className="text-base leading-snug">{a.courses?.title}</b><span className="muted text-xs">{new Date(a.created_at).toLocaleDateString()} · ৳{inv?.amount}</span></div>
            <AdmissionSteps current={step as 1 | 2 | 3 | 4} bn={bn} rejected={a.status === "rejected"} />
            {a.rejection_reason && <p className="mb-2 text-red-700">{a.rejection_reason}</p>}
            <div className="flex flex-wrap gap-2"><Link href={cta[1]} className="btn btn-sm">{cta[0]}</Link>{cta[1] !== `/my/admissions/${a.id}` && <Link href={`/my/admissions/${a.id}`} className="btn-outline btn-sm">{T("বিস্তারিত", "Details")}</Link>}</div></div>); })}
        {!adms?.length && <p className="empty">{T("এখনো কোনো আবেদন নেই।", "No applications yet.")} <Link className="link" href="/courses">{T("কোর্স দেখুন", "Browse courses")}</Link></p>}</div>
      {!!groups?.length && <><h2 className="section-title mt-8">{T("হোয়াটসঅ্যাপ ক্লাস গ্রুপ", "WhatsApp class groups")}</h2>
        {groups.map((g: any) => <form key={g.id} action={invite} className="card mt-3 text-sm"><input type="hidden" name="group" value={g.id} /><b>{g.name}</b> ({g.course_title})<p>{g.description}</p><SubmitButton className="btn btn-ok mt-3 w-full sm:w-auto">{T("গ্রুপে যোগ দিন", "Join group")}</SubmitButton></form>)}
        <p className="mt-2 text-xs text-slate-500">Note: WhatsApp invite links cannot automatically verify actual group membership.</p></>}
    </Shell>);
}
