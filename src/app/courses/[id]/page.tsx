import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { Shell } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
export const dynamic = "force-dynamic";
async function apply(fd: FormData) {
  "use server";
  const id = String(fd.get("course"));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { await flash("info", "Please login or register to apply."); redirect("/login"); }
  const whatsapp = String(fd.get("whatsapp") ?? "").replace(/[\s-]/g, "");
  if (!/^\+?\d{10,15}$/.test(whatsapp)) { await flash("error", "Enter a valid WhatsApp number (digits only, e.g. 01XXXXXXXXX)."); redirect(`/courses/${id}`); }
  const { error } = await supabase.rpc("apply_for_course", { p_course: id, p_name_en: String(fd.get("name_en")), p_college: String(fd.get("college_name")), p_year: String(fd.get("dhms_year")), p_whatsapp: whatsapp, p_class_930: fd.get("class_930") === "yes", p_note: String(fd.get("note") ?? "") || null });
  if (error && error.message.includes("duplicate")) { await flash("info", "You have already applied for this course."); redirect("/my/admissions"); }
  if (error) { await flash("error", "Could not submit: " + error.message); redirect(`/courses/${id}`); }
  await flash("success", "Application submitted. Next: pay the fee, then wait for admin approval / আবেদন জমা হয়েছে");
  redirect("/my/admissions");
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: c } = await supabase.from("courses").select("id,title,description,fee").eq("id", id).eq("is_published", true).maybeSingle();
  if (!c) notFound();
  const { data: profile } = user ? await supabase.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle() : { data: null };
  const { data: mine } = user ? await supabase.from("admissions").select("status").eq("course_id", id).eq("student_id", user.id).maybeSingle() : { data: null };
  return (
    <Shell title={c.title}>
      <div className="card mb-6"><p className="whitespace-pre-line leading-relaxed text-slate-600 dark:text-slate-300">{c.description}</p><div className="mt-4 flex items-baseline gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"><span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Fee</span><span className="text-2xl font-bold text-teal-700 dark:text-teal-300">৳{c.fee}</span></div></div>
      {!user ? <div className="card text-sm">Please <Link className="font-semibold text-teal-700 underline" href="/login">login</Link> or <Link className="font-semibold text-teal-700 underline" href="/register">register</Link> to apply.</div>
      : mine ? <div className="card text-sm">You have already applied. Status: <b>{mine.status}</b>. <Link className="font-semibold text-teal-700 underline" href="/my/admissions">Open my admissions</Link></div>
      : (
        <form action={apply} className="card grid gap-3">
          <input type="hidden" name="course" value={c.id} />
          <label className="grid gap-1 text-sm font-medium">আপনার নাম (ইংরেজিতে) *<input name="name_en" required minLength={2} defaultValue={/^[\x00-\x7F]*$/.test(profile?.full_name ?? "") ? profile?.full_name ?? "" : ""} placeholder="Your name in English" className="field" /></label>
          <label className="grid gap-1 text-sm font-medium">কলেজের নাম *<input name="college_name" required minLength={2} placeholder="Your college name" className="field" /></label>
          <label className="grid gap-1 text-sm font-medium">আপনি DHMS কোন বর্ষে *<select name="dhms_year" required defaultValue="" className="field"><option value="" disabled>Select</option><option value="1">১ম</option><option value="2">২য়</option><option value="3">৩য়</option><option value="4">৪র্থ</option><option value="intern">ইন্টারনি</option><option value="other">অন্যান্য</option></select></label>
          <label className="grid gap-1 text-sm font-medium">আপনার হোয়াটসঅ্যাপ নাম্বার *<input name="whatsapp" type="tel" required defaultValue={profile?.phone ?? ""} placeholder="01XXXXXXXXX" className="field" /></label>
          <fieldset className="text-sm"><legend className="mb-2 font-medium">রাত ৯ঃ৩০ মিনিটে ক্লাস করতে পারবেন? *</legend>
            <div className="grid grid-cols-2 gap-2"><label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 dark:border-slate-700 dark:has-[:checked]:bg-teal-950/40"><input type="radio" name="class_930" value="yes" required className="accent-teal-700" /> হ্যাঁ</label><label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 dark:border-slate-700 dark:has-[:checked]:bg-teal-950/40"><input type="radio" name="class_930" value="no" className="accent-teal-700" /> না</label></div></fieldset>
          <label className="grid gap-1 text-sm font-medium">আরও কিছু জানাতে চাইলে (ঐচ্ছিক)<textarea name="note" rows={3} className="field" /></label>
          <SubmitButton className="btn w-full">আবেদন জমা দিন / Submit application</SubmitButton>
        </form>)}
    </Shell>);
}
