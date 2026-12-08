import { notFound, redirect } from "next/navigation";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await createClient(); const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: c } = await s.from("patient_cases").select("id,status,submitted_at,questionnaire_snapshot").eq("id", id).maybeSingle();
  if (!c) notFound();
  return (<main className="mx-auto max-w-2xl p-6 print:p-0"><h1 className="text-xl font-semibold">Case summary {c.id.slice(0, 8).toUpperCase()}</h1>
    <p className="text-xs">Status: {c.status} · {c.submitted_at && new Date(c.submitted_at).toLocaleString()}</p>
    <table className="mt-4 w-full text-sm"><tbody>{(c.questionnaire_snapshot as any[] | null)?.map((q) => <tr key={q.id} className="border-b"><td className="py-1 pr-3 align-top font-medium">{q.label_bn}</td><td>{Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer ?? "")}</td></tr>)}</tbody></table>
    <p className="mt-6 text-xs">For clinician review only. Not a diagnosis or prescription.</p>
    <SubmitButton className="mt-4 btn-outline !py-1 print:hidden" id="p">Use browser Print (Ctrl/Cmd+P)</SubmitButton></main>);
}
