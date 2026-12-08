import { redirect } from "next/navigation";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function markRead() { "use server"; const s = await createClient(); await s.from("notifications").update({ is_read: true }).eq("is_read", false); redirect("/notifications"); }
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(50);
  return <Shell title="Notifications"><form action={markRead} className="mb-4 flex justify-end"><SubmitButton className="btn-outline btn-sm">Mark all read</SubmitButton></form>
    <ul className="space-y-2">{data?.map((n) => <li key={n.id} className={`card relative text-sm ${n.is_read ? "" : "!border-teal-500/60 !bg-teal-50/60 dark:!bg-teal-950/30"}`}>{!n.is_read && <span className="absolute right-4 top-4 h-2.5 w-2.5 rounded-full bg-teal-500 ring-4 ring-teal-500/20" />}<b className="block pr-6 text-[15px]">{n.title}</b><p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">{n.body}</p><p className="mt-2 text-xs text-slate-400">{new Date(n.created_at).toLocaleString()}</p></li>)}{!data?.length && <li className="empty">Nothing yet.</li>}</ul></Shell>;
}
