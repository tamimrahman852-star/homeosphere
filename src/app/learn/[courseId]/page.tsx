import Link from "next/link";
import SubmitButton from "@/components/SubmitButton";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function done(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from("lesson_progress").upsert({ student_id: user!.id, lesson_id: String(fd.get("lesson")) });
  redirect("/learn/" + String(fd.get("course")));
}
async function submit(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from("submissions").insert({ assignment_id: String(fd.get("assignment")), student_id: user!.id, body: String(fd.get("body")) });
  redirect("/learn/" + String(fd.get("course")));
}
export default async function Page({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: course }, { data: lessons }, { data: prog }, { data: asg }, { data: subs }, { data: exams }, { data: atts }, { data: cert }] = await Promise.all([
    supabase.from("courses").select("title").eq("id", courseId).single(),
    supabase.from("lessons").select("*").eq("course_id", courseId).order("sort_order"),
    supabase.from("lesson_progress").select("lesson_id").eq("student_id", user.id), supabase.from("assignments").select("*").eq("course_id", courseId),
    supabase.from("submissions").select("*").eq("student_id", user.id), supabase.from("exams").select("id,title").eq("course_id", courseId).eq("is_published", true),
    supabase.from("exam_attempts").select("exam_id,score,total").eq("student_id", user.id), supabase.from("certificates").select("code").eq("course_id", courseId).eq("student_id", user.id).maybeSingle(),
  ]);
  if (!lessons) redirect("/learn");
  const doneSet = new Set(prog?.map((p) => p.lesson_id));
  const pct = lessons.length ? Math.round((lessons.filter((l) => doneSet.has(l.id)).length / lessons.length) * 100) : 0;
  return (
    <Shell title={course?.title ?? "Course"}>
      <div className="card mb-6"><div className="mb-2 flex justify-between text-sm font-semibold"><span>Progress</span><span className="text-teal-700 dark:text-teal-300">{pct}%</span></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-blue-600 transition-all" style={{ width: `${pct}%` }} /></div></div>
      {cert && <p className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">Certificate issued. Verification code: <b>{cert.code}</b></p>}
      <h2 className="h2 !mt-2">Lessons</h2>
      {lessons.map((l) => <div key={l.id} className="card my-3 text-sm"><div className="flex flex-wrap items-center gap-2"><b className="text-[15px]">{l.title}</b><span className="badge">{l.kind}</span>{l.url && <a className="link ml-auto" href={l.url} target="_blank" rel="noopener noreferrer">Open ↗</a>}</div>{l.body && <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-600 dark:text-slate-400">{l.body}</p>}<div className="mt-3">
        {doneSet.has(l.id) ? <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700 dark:bg-green-950/40 dark:text-green-300">✔ Completed</span> : <form action={done}><input type="hidden" name="lesson" value={l.id} /><input type="hidden" name="course" value={courseId} /><SubmitButton className="btn-outline btn-sm">Mark complete</SubmitButton></form>}</div></div>)}
      <h2 className="h2">Assignments</h2>
      {asg?.map((a) => { const s = subs?.find((x) => x.assignment_id === a.id); return (<div key={a.id} className="card my-3 text-sm"><b>{a.title}</b><p>{a.description}</p>
        {s ? <p>Submitted. Grade: {s.grade ?? "pending"} {s.feedback}</p> : <form action={submit} className="grid gap-2"><input type="hidden" name="assignment" value={a.id} /><input type="hidden" name="course" value={courseId} /><textarea name="body" required className={inp} /><SubmitButton className="btn w-full">Submit</SubmitButton></form>}</div>); })}
      <h2 className="h2">Exams</h2>
      {exams?.map((e) => { const at = atts?.find((x) => x.exam_id === e.id); return <div key={e.id} className="card my-3 flex items-center justify-between gap-3 text-sm"><b>{e.title}</b> {at ? <b>Score {at.score}/{at.total}</b> : <Link className="font-medium text-teal-700 underline-offset-2 hover:underline dark:text-teal-300" href={`/exams/${e.id}`}>Take exam →</Link>}</div>; })}
    </Shell>);
}
