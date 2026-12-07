import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.from("notices").select("*").eq("is_published", true).order("created_at", { ascending: false });
  return <Shell title="Notices"><ul className="space-y-3">{data?.map((n) => <li key={n.id} className="rounded border p-3 text-sm"><b>{n.title}</b><p>{n.body}</p></li>)}</ul></Shell>;
}
