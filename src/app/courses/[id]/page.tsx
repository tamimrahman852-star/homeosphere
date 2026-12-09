import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Clock, GraduationCap, Monitor, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { Shell } from "@/components/Shell";
import ApplyForm from "@/components/ApplyForm";
import AdmissionSteps from "@/components/AdmissionSteps";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";

async function apply(fd: FormData): Promise<{ error?: string; redirect?: string }> {
  "use server";
  const id = String(fd.get("course"));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { redirect: "/login" };
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  let education: unknown = [];
  try { education = JSON.parse(s("education")); } catch {}
  const profile = { name_en: s("name_en"), name_bn: s("name_bn"), father_name: s("father_name"), mother_name: s("mother_name"), dob: s("dob"), gender: s("gender"), whatsapp: s("whatsapp"), guardian_phone: s("guardian_phone"), address: s("address"), current_institute: s("current_institute"), education };
  const answers: Record<string, string> = { _note: s("note") };
  for (const [k, v] of fd.entries()) if (k.startsWith("f_") && typeof v === "string") answers[k.slice(2)] = v;
  const { data, error } = await supabase.rpc("apply_course", { p_course: id, p_profile: profile, p_answers: answers });
  if (error) {
    if (error.message.includes("duplicate")) return { redirect: "/my/admissions" };
    return { error: error.message };
  }
  await flash("success", "Application saved. Now complete the payment. / আবেদন সংরক্ষিত হয়েছে, এবার পেমেন্ট সম্পন্ন করুন।");
  return { redirect: `/my/admissions/${data}` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const bn = (await siteLang()) === "bn", T = (b: string, e: string) => (bn ? b : e);
  const { data: c } = await supabase.from("courses").select("*").eq("id", id).eq("is_published", true).maybeSingle();
  if (!c) notFound();
  const [{ data: fields }, { data: team }, { data: seats }] = await Promise.all([
    supabase.from("course_form_fields").select("field_key,label_bn,label_en,type,required,options").eq("course_id", id).eq("is_active", true).order("sort_order"),
    supabase.rpc("course_instructors", { p_course: id }), supabase.rpc("course_seats_left", { p_course: id }),
  ]);
  const { data: sp } = user ? await supabase.from("student_profiles").select("*").eq("user_id", user.id).maybeSingle() : { data: null };
  const { data: prof } = user ? await supabase.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle() : { data: null };
  const { data: mine } = user ? await supabase.from("admissions").select("status").eq("course_id", id).eq("student_id", user.id).maybeSingle() : { data: null };
  const closed = !c.admissions_open || (c.application_deadline && c.application_deadline < new Date().toISOString().slice(0, 10)) || seats === 0;
  const def = { name_en: sp?.name_en ?? (/^[\x00-\x7F]*$/.test(prof?.full_name ?? "") ? prof?.full_name ?? "" : ""), name_bn: sp?.name_bn ?? "", father_name: sp?.father_name ?? "", mother_name: sp?.mother_name ?? "", dob: sp?.dob ?? "", gender: sp?.gender ?? "", whatsapp: sp?.whatsapp ?? prof?.phone ?? "", guardian_phone: sp?.guardian_phone ?? "", address: sp?.address ?? "", current_institute: sp?.current_institute ?? "", education: (sp?.education as any[]) ?? [] };
  const Fact = ({ icon: I, k, v }: { icon: React.ComponentType<{ size?: number }>; k: string; v: React.ReactNode }) => v ? <div className="flex items-start gap-2 text-sm"><span className="icon-chip !h-9 !w-9 shrink-0"><I size={16} /></span><span><span className="muted block text-xs">{k}</span><b>{v}</b></span></div> : null;
  return (
    <Shell title={c.title} subtitle={c.subtitle ?? undefined}>
      <div className="card mb-6 space-y-4">
        {c.description && <p className="whitespace-pre-line leading-relaxed text-slate-600 dark:text-slate-300">{c.description}</p>}
        <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 dark:border-slate-800">
          <Fact icon={GraduationCap} k={T("কোর্স ফি", "Course fee")} v={Number(c.fee) === 0 ? T("বিনামূল্যে", "Free") : `৳${c.fee}`} />
          <Fact icon={Clock} k={T("সময়কাল", "Duration")} v={c.duration_text} />
          <Fact icon={CalendarDays} k={T("শুরু", "Starts")} v={c.start_date && new Date(c.start_date).toLocaleDateString(bn ? "bn-BD" : "en-GB", { dateStyle: "long" })} />
          <Fact icon={Clock} k={T("ক্লাসের সময়", "Schedule")} v={c.schedule_text} />
          <Fact icon={Monitor} k={T("মাধ্যম", "Mode")} v={c.mode} />
          <Fact icon={Users} k={T("আসন", "Seats")} v={seats === null || seats === undefined ? T("সীমাহীন", "Unlimited") : `${seats} ${T("টি বাকি", "left")}`} />
          <Fact icon={CalendarDays} k={T("আবেদনের শেষ তারিখ", "Apply by")} v={c.application_deadline && new Date(c.application_deadline).toLocaleDateString(bn ? "bn-BD" : "en-GB", { dateStyle: "long" })} />
          <Fact icon={Users} k={T("প্রশিক্ষক", "Instructors")} v={(team as any[] | null)?.map((t) => t.full_name).join(", ")} />
        </div>
        {c.requirements && <div><h3 className="font-semibold">{T("কারা আবেদন করতে পারবেন", "Who can apply")}</h3><p className="mt-1 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{c.requirements}</p></div>}
        {c.outcomes && <div><h3 className="font-semibold">{T("যা শিখবেন", "What you will learn")}</h3><p className="mt-1 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{c.outcomes}</p></div>}
      </div>
      <h2 className="section-title">{T("ভর্তির ধাপ", "How admission works")}</h2>
      <ol className="mb-6 grid gap-2 text-sm sm:grid-cols-4">{[T("আবেদন ফর্ম পূরণ", "Fill the application"), T("ফি জমা ও ট্রানজেকশন আইডি", "Pay the fee & submit transaction ID"), T("অ্যাডমিন যাচাই", "Admin verification"), T("ভর্তি সম্পন্ন, ক্লাস শুরু", "Enrolled, start learning")].map((x, i) => <li key={i} className="card flex items-center gap-2 !p-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-teal-600 text-xs font-bold text-white">{i + 1}</span>{x}</li>)}</ol>
      {!user ? <div className="card text-sm">{T("আবেদন করতে ", "Please ")}<Link className="link font-semibold" href="/login">{T("লগইন", "login")}</Link>{T(" বা ", " or ")}<Link className="link font-semibold" href="/register">{T("রেজিস্টার করুন", "register")}</Link>{T("।", " to apply.")}</div>
        : mine ? <div className="card text-sm">{T("আপনি আবেদন করেছেন। অবস্থা: ", "You have already applied. Status: ")}<b>{mine.status}</b>. <Link className="link font-semibold" href="/my/admissions">{T("আমার ভর্তি", "Open my admissions")}</Link></div>
        : closed ? <div className="card text-sm font-semibold text-amber-700">{seats === 0 ? T("আসন পূর্ণ হয়ে গেছে।", "All seats are taken.") : T("এই কোর্সে এখন ভর্তি বন্ধ।", "Admissions are closed for this course.")}</div>
        : <><AdmissionSteps current={1} bn={bn} /><ApplyForm action={apply} courseId={c.id} def={def} fields={(fields as any[]) ?? []} bn={bn} draftKey={`apply-draft:${user.id}:${c.id}`} /></>}
    </Shell>);
}
