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
      <div className="mb-4 h-2 rounded bg-slate-200"><div className="h-2 rounded bg-brand" style={{ width: `${pct}%` }} /></div><p className="mb-4 text-xs">Progress {pct}%</p>
      {cert && <p className="mb-4 rounded bg-green-50 p-2 text-sm text-green-800">Certificate issued. Verification code: <b>{cert.code}</b></p>}
      <h2 className="font-semibold">Lessons</h2>
      {lessons.map((l) => <div key={l.id} className="my-2 card !p-3 text-sm"><b>{l.title}</b> ({l.kind}) {l.url && <a className="ml-2 font-medium text-teal-700 underline-offset-2 hover:underline dark:text-teal-300" href={l.url} target="_blank" rel="noopener noreferrer">Open</a>}<p>{l.body}</p>
        {doneSet.has(l.id) ? <span className="text-green-700">✔ done</span> : <form action={done}><input type="hidden" name="lesson" value={l.id} /><input type="hidden" name="course" value={courseId} /><SubmitButton className="btn-outline !px-3 !py-1">Mark complete</SubmitButton></form>}</div>)}
      <h2 className="mt-4 font-semibold">Assignments</h2>
      {asg?.map((a) => { const s = subs?.find((x) => x.assignment_id === a.id); return (<div key={a.id} className="my-2 card !p-3 text-sm"><b>{a.title}</b><p>{a.description}</p>
        {s ? <p>Submitted. Grade: {s.grade ?? "pending"} {s.feedback}</p> : <form action={submit} className="grid gap-2"><input type="hidden" name="assignment" value={a.id} /><input type="hidden" name="course" value={courseId} /><textarea name="body" required className={inp} /><SubmitButton className="btn w-full">Submit</SubmitButton></form>}</div>); })}
      <h2 className="mt-4 font-semibold">Exams</h2>
      {exams?.map((e) => { const at = atts?.find((x) => x.exam_id === e.id); return <div key={e.id} className="my-2 card !p-3 text-sm">{e.title} {at ? <b>Score {at.score}/{at.total}</b> : <Link className="font-medium text-teal-700 underline-offset-2 hover:underline dark:text-teal-300" href={`/exams/${e.id}`}>Take exam</Link>}</div>; })}
    </Shell>);
}
