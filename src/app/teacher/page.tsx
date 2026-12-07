import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
const v = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
async function add(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const c = v(fd, "course"), t = v(fd, "t");
  let error: any = null;
  if (t === "lesson") ({ error } = await supabase.from("lessons").insert({ course_id: c, title: v(fd, "title"), kind: v(fd, "kind"), url: v(fd, "url") || null, body: v(fd, "body") || null, sort_order: Number(v(fd, "order") || 0) }));
  if (t === "assignment") ({ error } = await supabase.from("assignments").insert({ course_id: c, title: v(fd, "title"), description: v(fd, "body") || null }));
  if (t === "exam") {
    const { data: ex, error: e1 } = await supabase.from("exams").insert({ course_id: c, title: v(fd, "title"), is_published: true }).select("id").single();
    error = e1;
    if (ex) for (const [i, line] of v(fd, "body").split("\n").filter(Boolean).entries()) {
      const p = line.split("|").map((x) => x.trim()); const correct = Number(p.pop()) - 1; const prompt = p.shift()!;
      const { data: q } = await supabase.from("exam_questions").insert({ exam_id: ex.id, prompt, options: p, sort_order: i }).select("id").single();
      if (q) await supabase.from("exam_answer_keys").insert({ question_id: q.id, correct_index: correct });
    }
  }
  if (t === "announce") {
    const { data: en } = await supabase.from("enrollments").select("student_id").eq("course_id", c);
    error = null; void en; // announcements go via notices for now
    ({ error } = await supabase.from("notices").insert({ title: v(fd, "title"), body: v(fd, "body") }).select());
  }
  redirect("/teacher" + (error ? "?error=" + encodeURIComponent(error.message) : ""));
}
async function grade(fd: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.from("submissions").update({ grade: Number(v(fd, "grade")), feedback: v(fd, "feedback") }).eq("id", v(fd, "id"));
  redirect("/teacher");
}
async function cert(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.rpc("issue_certificate", { p_course: v(fd, "course"), p_student: v(fd, "student") });
  redirect("/teacher" + (error ? "?error=" + encodeURIComponent(error.message) : ""));
}
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: mine } = await supabase.from("course_teachers").select("course_id,courses(title)").eq("teacher_id", user.id);
  if (!mine?.length) return <Shell title="Teacher"><p className="text-sm">You are not assigned to any course. An admin assigns teachers.</p></Shell>;
  const ids = mine.map((m) => m.course_id);
  const { data: subs } = await supabase.from("submissions").select("id,body,grade,assignments!inner(title,course_id),profiles(full_name)").in("assignments.course_id", ids);
  const { data: enr } = await supabase.from("enrollments").select("course_id,student_id,profiles(full_name)").in("course_id", ids);
  return (
    <Shell title="Teacher Dashboard">
      {error && <p className="mb-3 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      {mine.map((m: any) => (<section key={m.course_id} className="mb-6 rounded border p-3"><h2 className="font-semibold text-brand">{m.courses?.title}</h2>
        <p className="text-xs">Students: {enr?.filter((e) => e.course_id === m.course_id).length}</p>
        {["lesson", "assignment", "exam", "announce"].map((t) => (<details key={t} className="my-1 text-sm"><summary className="cursor-pointer">Add {t}</summary>
          <form action={add} className="mt-1 grid gap-2"><input type="hidden" name="course" value={m.course_id} /><input type="hidden" name="t" value={t} />
            <input name="title" required placeholder="Title" className={inp} />
            {t === "lesson" && <><select name="kind" className={inp}><option value="video">Video link</option><option value="pdf">PDF link</option><option value="text">Text</option><option value="live">Live class link</option></select><input name="url" placeholder="URL" className={inp} /><input name="order" type="number" placeholder="Order" className={inp} /></>}
            <textarea name="body" placeholder={t === "exam" ? "One per line: question|option1|option2|option3|correct option number" : "Text"} className={inp} /><button className="rounded bg-brand p-2 text-white">Save</button></form></details>))}
        <form action={cert} className="mt-2 flex gap-2 text-sm"><input type="hidden" name="course" value={m.course_id} /><select name="student" className="rounded border text-slate-900">{enr?.filter((e) => e.course_id === m.course_id).map((e: any) => <option key={e.student_id} value={e.student_id}>{e.profiles?.full_name ?? e.student_id.slice(0, 8)}</option>)}</select><button className="rounded border px-2">Issue certificate</button></form></section>))}
      <h2 className="font-semibold">Submissions</h2>
      {subs?.map((s: any) => <form key={s.id} action={grade} className="my-2 rounded border p-2 text-sm"><input type="hidden" name="id" value={s.id} /><b>{s.assignments?.title}</b> · {s.profiles?.full_name}<p>{s.body}</p><input name="grade" type="number" defaultValue={s.grade ?? ""} placeholder="Grade" className="mr-2 rounded border p-1 text-slate-900" /><input name="feedback" placeholder="Feedback" className="mr-2 rounded border p-1 text-slate-900" /><button className="rounded bg-brand px-2 text-white">Save grade</button></form>)}
    </Shell>);
}
