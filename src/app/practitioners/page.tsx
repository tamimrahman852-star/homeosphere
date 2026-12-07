import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.from("practitioner_profiles").select("user_id,qualification,bio,profiles(full_name)").eq("verification_status", "verified");
  return <Shell title="Verified Practitioners"><ul className="space-y-3">{data?.map((p: any) => <li key={p.user_id} className="rounded border p-3 text-sm"><b>{p.profiles?.full_name}</b> ✔ verified<br />{p.qualification}<p>{p.bio}</p></li>)}{!data?.length && <li className="text-slate-500">No verified practitioners yet.</li>}</ul></Shell>;
}
