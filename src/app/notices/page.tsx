import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.from("notices").select("*").eq("is_published", true).order("created_at", { ascending: false });
  return <Shell title="Notices"><ul className="space-y-3">{data?.map((n) => <li key={n.id} className="card flex gap-3 text-sm"><span className="icon-chip"><Bell size={18} /></span><div className="min-w-0 flex-1"><b className="text-base leading-snug">{n.title}</b>{n.created_at && <p className="mt-0.5 text-xs text-slate-400">{new Date(n.created_at).toLocaleDateString()}</p>}{n.body && <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-600 dark:text-slate-400">{n.body}</p>}</div></li>)}{!data?.length && <li className="empty">No notices yet.</li>}</ul></Shell>;
}
