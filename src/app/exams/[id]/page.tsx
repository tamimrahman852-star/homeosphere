import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function submit(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const id = String(fd.get("exam"));
  const answers: Record<string, number> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("q_")) answers[k.slice(2)] = Number(v);
  const { error } = await supabase.rpc("submit_exam", { p_exam: id, p_answers: answers });
  if (error) { await flash("error", error.message.includes("duplicate") ? "You already took this exam." : "Could not submit exam."); redirect("/learn"); }
  await flash("success", "Exam submitted. Your score is below.");
  redirect("/exams/" + id);
}
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const { id } = await params; const { done } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: exam } = await supabase.from("exams").select("title").eq("id", id).single();
  const { data: att } = await supabase.from("exam_attempts").select("score,total").eq("exam_id", id).maybeSingle();
  const { data: qs } = await supabase.from("exam_questions").select("id,prompt,options").eq("exam_id", id).order("sort_order");
  if (att) return <Shell title={exam?.title ?? "Exam"}><div className="card text-center"><p className="text-sm text-slate-500">{done && "Submitted. "}Your score</p><p className="mt-1 text-4xl font-bold text-teal-700 dark:text-teal-300">{att.score} / {att.total}</p></div></Shell>;
  return (
    <Shell title={exam?.title ?? "Exam"}>
      <form action={submit} className="space-y-4"><input type="hidden" name="exam" value={id} />
        {qs?.map((q) => <fieldset key={q.id} className="card text-sm"><legend className="float-left mb-3 w-full text-[15px] font-semibold leading-snug">{q.prompt}</legend><div className="clear-both grid gap-2">{(q.options as string[]).map((o, i) => <label key={i} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 transition has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 dark:border-slate-700 dark:has-[:checked]:bg-teal-950/40"><input type="radio" required name={`q_${q.id}`} value={i} className="h-4 w-4 accent-teal-700" /> {o}</label>)}</div></fieldset>)}
        <SubmitButton className="btn w-full sm:w-auto">Submit (one attempt only)</SubmitButton></form>
    </Shell>);
}
