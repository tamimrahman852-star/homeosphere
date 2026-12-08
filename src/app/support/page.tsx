import { redirect } from "next/navigation";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function open(fd: FormData) { "use server"; const s = await createClient(); const { data: { user } } = await s.auth.getUser(); await s.from("support_tickets").insert({ user_id: user!.id, subject: String(fd.get("subject")), body: String(fd.get("body")) }); redirect("/support"); }
async function reply(fd: FormData) { "use server"; const s = await createClient(); await s.from("support_tickets").update({ reply: String(fd.get("reply")), status: "closed" }).eq("id", String(fd.get("id"))); redirect("/support"); }
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: adm } = await supabase.rpc("is_admin");
  const { data: sup } = await supabase.rpc("has_role", { role_code: "support_staff" });
  const staff = adm || sup;
  const { data } = await supabase.from("support_tickets").select("*").order("created_at", { ascending: false });
  return (<Shell title="Support"><form action={open} className="card mb-6 grid gap-3"><input name="subject" required placeholder="Subject" className={inp} /><textarea name="body" required placeholder="Describe your problem" className={inp} /><SubmitButton className="btn w-full">Open ticket</SubmitButton></form>
    {data?.map((t) => <div key={t.id} className="card my-3 text-sm"><div className="flex items-start justify-between gap-3"><b className="text-[15px]">{t.subject}</b><span className="badge">{t.status}</span></div><p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-400">{t.body}</p>{t.reply && <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"><b>Reply:</b> {t.reply}</p>}
      {staff && t.status === "open" && <form action={reply} className="form-row mt-3"><input type="hidden" name="id" value={t.id} /><input name="reply" required className={inp} /><SubmitButton className="btn">Reply</SubmitButton></form>}</div>)}</Shell>);
}
