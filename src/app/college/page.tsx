import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { finish } from "@/lib/flash";
import { Shell } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
export const dynamic = "force-dynamic";
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim() || null;
async function saveCollege(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.from("colleges").update({ phone: s(fd, "phone"), email: s(fd, "email"), website: s(fd, "website"), address: s(fd, "address"), description: s(fd, "description") }).eq("id", String(fd.get("id")));
  return finish("/college", error, "College details saved");
}
async function addCourse(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.from("courses").insert({ college_id: String(fd.get("id")), title: s(fd, "title"), description: s(fd, "description"), fee: Number(fd.get("fee") || 0), is_published: true });
  return finish("/college", error, "Course added");
}
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: mine } = await supabase.from("college_admins").select("college_id,colleges(*)").eq("user_id", user.id);
  if (!mine?.length) return <Shell title="College admin"><p className="card text-sm">You are not assigned to a college. A site administrator assigns college admins.</p></Shell>;
  const ids = mine.map((m) => m.college_id);
  const { data: adms } = await supabase.from("admissions").select("id,status,created_at,courses!inner(title,college_id),profiles(full_name)").in("courses.college_id", ids).order("created_at", { ascending: false }).limit(50);
  return (
    <Shell title="College admin" wide>
      {mine.map((m: any) => (
        <section key={m.college_id} className="card mb-6 space-y-3">
          <h2 className="text-lg font-bold">{m.colleges?.name}</h2>
          <form action={saveCollege} className="grid gap-2 sm:grid-cols-2"><input type="hidden" name="id" value={m.college_id} />
            <input name="phone" defaultValue={m.colleges?.phone ?? ""} placeholder="Phone" className="field" /><input name="email" defaultValue={m.colleges?.email ?? ""} placeholder="Email" className="field" />
            <input name="website" defaultValue={m.colleges?.website ?? ""} placeholder="Website" className="field" /><input name="address" defaultValue={m.colleges?.address ?? ""} placeholder="Address" className="field" />
            <textarea name="description" defaultValue={m.colleges?.description ?? ""} placeholder="Description" className="field sm:col-span-2" /><SubmitButton className="btn sm:col-span-2">Save details</SubmitButton></form>
          <form action={addCourse} className="grid gap-2 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-2"><input type="hidden" name="id" value={m.college_id} /><b className="sm:col-span-2">Add course</b>
            <input name="title" required placeholder="Course title" className="field" /><input name="fee" type="number" min="0" placeholder="Fee (BDT)" className="field" /><textarea name="description" placeholder="Description" className="field sm:col-span-2" /><SubmitButton className="btn sm:col-span-2">Add course</SubmitButton></form>
        </section>))}
      <h2 className="h2">Applications to your courses</h2>
      <div className="space-y-2">{adms?.map((a: any) => <div key={a.id} className="card flex items-center justify-between gap-3 !p-3.5 text-sm"><span className="min-w-0">{a.profiles?.full_name} → {a.courses?.title}</span><span className="badge">{a.status}</span></div>)}{!adms?.length && <p className="text-sm text-slate-500">None yet.</p>}</div>
      <p className="mt-3 text-xs text-slate-500">Approval and payment verification are handled by the site administrator.</p>
    </Shell>);
}
