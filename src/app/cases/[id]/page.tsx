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
  return (<main className="mx-auto max-w-2xl px-4 py-6 sm:p-8 print:p-0"><h1 className="text-2xl font-bold tracking-tight">Case summary {c.id.slice(0, 8).toUpperCase()}</h1>
    <p className="text-xs">Status: {c.status} · {c.submitted_at && new Date(c.submitted_at).toLocaleString()}</p>
    <div className="card mt-5 !p-0 overflow-hidden print:border-0 print:shadow-none"><table className="w-full text-sm"><tbody>{(c.questionnaire_snapshot as any[] | null)?.map((q) => <tr key={q.id} className="flex flex-col border-b border-slate-100 px-4 py-3 last:border-0 dark:border-slate-800 sm:table-row"><td className="pb-1 align-top text-xs font-semibold text-slate-500 sm:w-2/5 sm:py-3 sm:pl-4 sm:pr-3 sm:text-sm sm:text-slate-700 dark:sm:text-slate-300">{q.label_bn}</td><td className="sm:py-3 sm:pr-4">{Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer ?? "")}</td></tr>)}</tbody></table></div>
    <p className="mt-6 text-xs">For clinician review only. Not a diagnosis or prescription.</p>
    <SubmitButton className="btn-outline mt-5 w-full sm:w-auto print:hidden" id="p">Use browser Print (Ctrl/Cmd+P)</SubmitButton></main>);
}
