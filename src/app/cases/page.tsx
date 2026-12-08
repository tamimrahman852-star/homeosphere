import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { createClient } from "@/lib/supabase/server";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";
const doc: Record<string, [string, string]> = { none: ["ডাক্তারকে পাঠানো হয়নি", "Not sent to a doctor"], sent: ["ডাক্তারকে পাঠানো হয়েছে", "Sent to doctor"], viewed: ["ডাক্তার দেখেছেন", "Doctor viewed"], replied: ["ডাক্তার উত্তর দিয়েছেন", "Doctor replied"] };

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const bn = (await siteLang()) === "bn";
  const { data: cases, error } = await supabase.from("patient_cases").select("id,status,engine,doctor_status,doctor_id,created_at,submitted_at,updated_at").eq("patient_id", user.id).order("created_at", { ascending: false });
  const { data: docs } = await supabase.rpc("list_doctors");
  const name = (id: string | null) => (docs as any[] | null)?.find((d) => d.user_id === id)?.full_name;
  return (
    <Shell title={bn ? "আমার কেস" : "My cases"}>
      <div className="mb-4"><Link href="/cases/new" className="btn">{bn ? "নতুন কেস শুরু / ড্রাফট চালিয়ে যান" : "Start new case / continue draft"}</Link></div>
      {error && <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error.message}</p>}
      <ul className="space-y-2">
        {cases?.map((c) => (
          <li key={c.id}><Link href={c.status === "draft" && c.engine ? "/cases/new" : `/cases/${c.id}`} className="card !p-3 flex flex-wrap items-center justify-between gap-2 text-sm hover:border-teal-500">
            <span><b>#{c.id.slice(0, 8).toUpperCase()}</b> · {new Date(c.submitted_at ?? c.updated_at ?? c.created_at).toLocaleDateString()}{name(c.doctor_id) && <> · {bn ? "ডা." : "Dr."} {name(c.doctor_id)}</>}</span>
            <span className="flex gap-2"><span className="badge">{c.status === "draft" ? (bn ? "ড্রাফট" : "Draft") : bn ? "জমা হয়েছে" : "Submitted"}</span>{c.status !== "draft" && c.engine && <span className="badge">{doc[c.doctor_status]?.[bn ? 0 : 1]}</span>}</span>
          </Link></li>
        ))}
        {!cases?.length && <li className="muted text-sm">{bn ? "এখনো কোনো কেস নেই।" : "No cases yet."}</li>}
      </ul>
    </Shell>
  );
}
