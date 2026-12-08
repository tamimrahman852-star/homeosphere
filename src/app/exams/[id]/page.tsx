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
  if (att) return <Shell title={exam?.title ?? "Exam"}><p>{done && "Submitted. "}Your score: <b>{att.score} / {att.total}</b></p></Shell>;
  return (
    <Shell title={exam?.title ?? "Exam"}>
      <form action={submit} className="space-y-4"><input type="hidden" name="exam" value={id} />
        {qs?.map((q) => <fieldset key={q.id} className="card !p-3 text-sm"><legend className="font-medium">{q.prompt}</legend>{(q.options as string[]).map((o, i) => <label key={i} className="block"><input type="radio" required name={`q_${q.id}`} value={i} /> {o}</label>)}</fieldset>)}
        <SubmitButton className="btn">Submit (one attempt only)</SubmitButton></form>
    </Shell>);
}
