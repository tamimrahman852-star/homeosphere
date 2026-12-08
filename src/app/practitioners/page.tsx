import { BadgeCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.from("practitioner_profiles").select("user_id,qualification,bio,profiles!user_id(full_name)").eq("verification_status", "verified");
  return <Shell title="Verified Practitioners" subtitle="Credentials checked by an administrator." wide><ul className="grid gap-4 sm:grid-cols-2">{data?.map((p: any) => <li key={p.user_id} className="card text-sm"><div className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal-500 to-blue-700 text-lg font-bold text-white shadow">{(p.profiles?.full_name ?? "?").trim().charAt(0).toUpperCase()}</span><div className="min-w-0"><b className="block truncate text-base">{p.profiles?.full_name}</b><span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300 dark:ring-emerald-800"><BadgeCheck size={13} />Verified</span></div></div>{p.qualification && <p className="mt-3 font-medium">{p.qualification}</p>}{p.bio && <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">{p.bio}</p>}</li>)}{!data?.length && <li className="empty sm:col-span-2">No verified practitioners yet.</li>}</ul></Shell>;
}
