import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import CaseChat from "@/components/CaseChat";
import { createClient } from "@/lib/supabase/server";
import { siteLang, UUID_RE } from "@/lib/caseServer";
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const bn = (await siteLang()) === "bn";
  const { data: c } = await supabase.from("patient_cases").select("id,patient_id,doctor_id,status").eq("id", id).maybeSingle();
  if (!c || c.status === "draft" || !c.doctor_id) notFound();
  const mine = c.patient_id === user.id;
  const { data: isDoc } = await supabase.rpc("case_is_assigned_doctor", { p_case: id });
  if (!mine && !isDoc) notFound();
  const [{ data: msgs }, { data: inbox }] = await Promise.all([
    supabase.from("case_messages").select("id,author_id,author_role,body,created_at").eq("case_id", id).order("created_at"),
    supabase.rpc("chat_inbox"),
  ]);
  const other = (inbox as any[] | null)?.find((r) => r.case_id === id)?.other_name ?? (mine ? (bn ? "ডাক্তার" : "Doctor") : (bn ? "রোগী" : "Patient"));
  return (
    <Shell title={bn ? "চ্যাট" : "Chat"} wide>
      <p className="mb-3 text-sm"><Link className="link" href="/chat">← {bn ? "সব মেসেজ" : "All messages"}</Link> · <Link className="link" href={`/cases/${id}`}>{bn ? "কেস দেখুন" : "Open case"} #{id.slice(0, 8).toUpperCase()}</Link></p>
      <div className="card mx-auto max-w-2xl"><CaseChat caseId={id} meId={user.id} myRole={mine ? "patient" : "doctor"} otherName={mine ? `${bn ? "ডা. " : "Dr. "}${other}` : other} initial={(msgs as any[]) ?? []} bn={bn} height="h-[60dvh]" /></div>
    </Shell>
  );
}
