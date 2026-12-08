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
  return (<Shell title="Support"><form action={open} className="mb-4 grid gap-2"><input name="subject" required placeholder="Subject" className={inp} /><textarea name="body" required placeholder="Describe your problem" className={inp} /><SubmitButton className="btn w-full">Open ticket</SubmitButton></form>
    {data?.map((t) => <div key={t.id} className="my-2 card !p-3 text-sm"><b>{t.subject}</b> · {t.status}<p>{t.body}</p>{t.reply && <p className="mt-1 text-green-700">Reply: {t.reply}</p>}
      {staff && t.status === "open" && <form action={reply} className="mt-1 flex gap-2"><input type="hidden" name="id" value={t.id} /><input name="reply" required className={inp} /><SubmitButton className="btn !py-1.5">Reply</SubmitButton></form>}</div>)}</Shell>);
}
