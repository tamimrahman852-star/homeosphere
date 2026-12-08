import Link from "next/link";
import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function apply(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { await flash("info", "Please login or register to apply."); redirect("/login"); }
  const { error } = await supabase.rpc("apply_for_course", { p_course: String(fd.get("course")) });
  if (error && error.message.includes("duplicate")) { await flash("info", "You have already applied for this course."); redirect("/my/admissions"); }
  if (error) { await flash("error", "Could not apply: " + error.message); redirect("/courses"); }
  await flash("success", "Application submitted. Next: pay the invoice below / আবেদন জমা হয়েছে, এবার পেমেন্ট করুন");
  redirect("/my/admissions");
}
export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("id,title,description,fee,colleges(name)").eq("is_published", true);
  return (
    <Shell title="Courses">
      <ul className="space-y-3">{data?.map((c: any) => (
        <li key={c.id} className="card !p-3 text-sm"><b>{c.title}</b> {c.colleges?.name && `— ${c.colleges.name}`}<p>{c.description}</p>
          <p className="mt-1">Fee: ৳{c.fee}</p><form action={apply} className="mt-2"><input type="hidden" name="course" value={c.id} /><SubmitButton className="btn !py-1">Apply</SubmitButton></form></li>))}
        {!data?.length && <li className="text-slate-500">No courses published yet.</li>}</ul>
    </Shell>);
}
