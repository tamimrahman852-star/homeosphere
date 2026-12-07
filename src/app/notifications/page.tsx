import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function markRead() { "use server"; const s = await createClient(); await s.from("notifications").update({ is_read: true }).eq("is_read", false); redirect("/notifications"); }
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(50);
  return <Shell title="Notifications"><form action={markRead}><button className="btn btn-ghost btn-sm mb-3">Mark all read</button></form>
    <ul className="space-y-2">{data?.map((n) => <li key={n.id} className={`card text-sm ${n.is_read ? "" : "card-active"}`}><b>{n.title}</b><p>{n.body}</p><p className="text-xs muted">{new Date(n.created_at).toLocaleString()}</p></li>)}{!data?.length && <li className="text-sm muted">Nothing yet.</li>}</ul></Shell>;
}
