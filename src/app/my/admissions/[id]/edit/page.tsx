import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import ApplyForm from "@/components/ApplyForm";
import AdmissionSteps from "@/components/AdmissionSteps";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";

async function update(fd: FormData): Promise<{ error?: string; redirect?: string }> {
  "use server";
  const id = String(fd.get("admission"));
  const supabase = await createClient();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  let education: unknown = [];
  try { education = JSON.parse(s("education")); } catch {}
  const profile = { name_en: s("name_en"), name_bn: s("name_bn"), father_name: s("father_name"), mother_name: s("mother_name"), dob: s("dob"), gender: s("gender"), whatsapp: s("whatsapp"), guardian_phone: s("guardian_phone"), address: s("address"), current_institute: s("current_institute"), education };
  const answers: Record<string, string> = { _note: s("note") };
  for (const [k, v] of fd.entries()) if (k.startsWith("f_") && typeof v === "string") answers[k.slice(2)] = v;
  const { error } = await supabase.rpc("update_application", { p_adm: id, p_profile: profile, p_answers: answers });
  if (error) return { error: error.message };
  await flash("success", "Application updated / আবেদন সংশোধিত হয়েছে");
  return { redirect: `/my/admissions/${id}` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const bn = (await siteLang()) === "bn", T = (b: string, e: string) => (bn ? b : e);
  const { data: a } = await supabase.from("admissions").select("id,course_id,status,name_en,whatsapp,college_name,form_data,education_snapshot,profile_snapshot,note,courses(title)").eq("id", id).eq("student_id", user.id).maybeSingle();
  if (!a) notFound();
  if (a.status !== "submitted") redirect(`/my/admissions/${id}`);
  const { data: fields } = await supabase.from("course_form_fields").select("field_key,label_bn,label_en,type,required,options").eq("course_id", a.course_id).eq("is_active", true).order("sort_order");
  const p: any = a.profile_snapshot ?? {};
  const def = { name_en: a.name_en ?? "", name_bn: p.name_bn ?? "", father_name: p.father_name ?? "", mother_name: p.mother_name ?? "", dob: p.dob ?? "", gender: p.gender ?? "", whatsapp: a.whatsapp ?? "", guardian_phone: p.guardian_phone ?? "", address: p.address ?? "", current_institute: a.college_name ?? "", education: (a.education_snapshot as any[]) ?? [] };
  return (
    <Shell title={T("আবেদন সংশোধন", "Edit application")} subtitle={(a.courses as any)?.title}>
      <p className="mb-4 text-sm"><Link className="link" href={`/my/admissions/${id}`}>← {T("ফিরে যান", "Back")}</Link></p>
      <AdmissionSteps current={1} bn={bn} />
      <ApplyForm action={update} courseId={a.course_id} admissionId={id} def={def} answers={{ ...((a.form_data as any) ?? {}), _note: a.note ?? "" }} fields={(fields as any[]) ?? []} bn={bn} submitLabel={T("সংরক্ষণ করে পেমেন্টে যান", "Save and go to payment")} />
    </Shell>);
}
