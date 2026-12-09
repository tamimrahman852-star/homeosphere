import Link from "next/link";
import { BadgeCheck, CalendarPlus, ClipboardList } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const bn = (await siteLang()) === "bn", T = (b: string, e: string) => (bn ? b : e);
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = await supabase.rpc("directory_doctors");
  return (
    <Shell title={T("যাচাইকৃত চিকিৎসক", "Verified Practitioners")} subtitle={T("অ্যাডমিন দ্বারা যোগ্যতা যাচাই করা হয়েছে।", "Credentials checked by an administrator.")} wide>
      <ul className="grid gap-4 sm:grid-cols-2">{(data as any[] | null)?.map((p) => (
        <li key={p.user_id} className="card text-sm"><div className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal-500 to-blue-700 text-lg font-bold text-white shadow">{(p.full_name ?? "?").trim().charAt(0).toUpperCase()}</span>
          <div className="min-w-0"><b className="block truncate text-base">{p.full_name}</b><span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300 dark:ring-emerald-800"><BadgeCheck size={13} />{T("যাচাইকৃত", "Verified")}</span></div></div>
          {p.qualification && <p className="mt-3 font-medium">{p.qualification}</p>}{p.bio && <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">{p.bio}</p>}
          {user?.id !== p.user_id && <div className="mt-3 flex flex-wrap gap-2"><Link href="/cases/new" className="btn btn-sm"><ClipboardList size={15} />{T("কেস পাঠান", "Send my case")}</Link><Link href={`/appointments?doctor=${p.user_id}`} className="btn-outline btn-sm"><CalendarPlus size={15} />{T("অ্যাপয়েন্টমেন্ট", "Book appointment")}</Link></div>}</li>))}
        {!data?.length && <li className="empty sm:col-span-2">{T("এখনো কোনো যাচাইকৃত চিকিৎসক নেই।", "No verified practitioners yet.")}</li>}</ul></Shell>);
}
