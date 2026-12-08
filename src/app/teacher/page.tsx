import { redirect } from "next/navigation";
import { flash, finish } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
import { uploadCredential } from "@/lib/upload";
import ApplicationStatus from "@/components/ApplicationStatus";
export const dynamic = "force-dynamic";
const v = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
async function applyTeacher(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const up = await uploadCredential(supabase, user.id, fd.get("document"));
  if (up.error) { await flash("error", up.error); redirect("/teacher"); }
  const row: Record<string, unknown> = { qualification: v(fd, "qualification"), experience: v(fd, "experience"), subjects: v(fd, "subjects"), status: "pending", rejection_reason: null, updated_at: new Date().toISOString() };
  if (up.path) row.document_path = up.path;
  const { data: existing } = await supabase.from("teacher_applications").select("user_id").eq("user_id", user.id).maybeSingle();
  const { error } = existing ? await supabase.from("teacher_applications").update(row).eq("user_id", user.id) : await supabase.from("teacher_applications").insert({ user_id: user.id, ...row });
  if (error) { await flash("error", "Could not submit: " + error.message); redirect("/teacher"); }
  await flash("success", "Application submitted. Status: pending admin review / আবেদন জমা হয়েছে");
  redirect("/teacher");
}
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
    ({ error } = await supabase.rpc("announce_course", { p_course: c, p_title: v(fd, "title"), p_body: v(fd, "body") }));
  }
  return finish("/teacher", error, "Done successfully");
}
async function grade(fd: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.from("submissions").update({ grade: Number(v(fd, "grade")), feedback: v(fd, "feedback") }).eq("id", v(fd, "id"));
  await flash("success", "Grade saved");
  redirect("/teacher");
}
async function cert(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.rpc("issue_certificate", { p_course: v(fd, "course"), p_student: v(fd, "student") });
  return finish("/teacher", error, "Done successfully");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: app } = await supabase.from("teacher_applications").select("*").eq("user_id", user.id).maybeSingle();
  const { data: isTeacher } = await supabase.rpc("has_role", { role_code: "teacher" });
  if (!isTeacher) return (
    <Shell title="Teacher">
      {app && <ApplicationStatus status={app.status} reason={app.rejection_reason} label="Teacher" />}
      {(!app || app.status === "rejected") && (
        <form action={applyTeacher} className="card grid gap-2"><p className="text-sm">{app ? "Update your details and apply again." : "Apply to become a teacher. An administrator reviews every application."}</p>
          <input name="qualification" required defaultValue={app?.qualification ?? ""} placeholder="Qualification" className={inp} /><input name="subjects" defaultValue={app?.subjects ?? ""} placeholder="Subjects you can teach" className={inp} /><textarea name="experience" defaultValue={app?.experience ?? ""} placeholder="Teaching experience" className={inp} />
          <label className="text-xs text-slate-500">Credential document (PDF/JPG/PNG, max 5MB)<input type="file" name="document" accept=".pdf,.jpg,.jpeg,.png" className="mt-1 block w-full text-sm" /></label>
          <SubmitButton className="btn w-full">{app ? "Apply again" : "Submit application"}</SubmitButton></form>)}
    </Shell>);
  const { data: mine } = await supabase.from("course_teachers").select("course_id,courses(title)").eq("teacher_id", user.id);
  if (!mine?.length) return <Shell title="Teacher"><ApplicationStatus status="approved" label="Teacher" /><p className="card text-sm">You are an approved teacher. You have not been assigned to a course yet. An administrator will assign your courses.</p></Shell>;
  const ids = mine.map((m) => m.course_id);
  const { data: subs } = await supabase.from("submissions").select("id,body,grade,assignments!inner(title,course_id),profiles(full_name)").in("assignments.course_id", ids);
  const { data: enr } = await supabase.from("enrollments").select("course_id,student_id,profiles(full_name)").in("course_id", ids);
  return (
    <Shell title="Teacher Dashboard">
      {error && <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {mine.map((m: any) => (<section key={m.course_id} className="mb-6 card !p-3"><h2 className="font-semibold text-brand">{m.courses?.title}</h2>
        <p className="text-xs">Students: {enr?.filter((e) => e.course_id === m.course_id).length}</p>
        {["lesson", "assignment", "exam", "announce"].map((t) => (<details key={t} className="my-1 text-sm"><summary className="cursor-pointer">{t === "announce" ? "Send announcement to students" : `Add ${t}`}</summary>
          <form action={add} className="mt-1 grid gap-2"><input type="hidden" name="course" value={m.course_id} /><input type="hidden" name="t" value={t} />
            <input name="title" required placeholder="Title" className={inp} />
            {t === "lesson" && <><select name="kind" className={inp}><option value="video">Video link</option><option value="pdf">PDF link</option><option value="text">Text</option><option value="live">Live class link</option></select><input name="url" placeholder="URL" className={inp} /><input name="order" type="number" placeholder="Order" className={inp} /></>}
            <textarea name="body" placeholder={t === "exam" ? "One per line: question|option1|option2|option3|correct option number" : "Text"} className={inp} /><SubmitButton className="btn w-full">Save</SubmitButton></form></details>))}
        <form action={cert} className="mt-2 flex gap-2 text-sm"><input type="hidden" name="course" value={m.course_id} /><select name="student" className="rounded border text-slate-900">{enr?.filter((e) => e.course_id === m.course_id).map((e: any) => <option key={e.student_id} value={e.student_id}>{e.profiles?.full_name ?? e.student_id.slice(0, 8)}</option>)}</select><SubmitButton className="btn-outline !px-3 !py-1">Issue certificate</SubmitButton></form></section>))}
      <h2 className="font-semibold">Submissions</h2>
      {subs?.map((s: any) => <form key={s.id} action={grade} className="my-2 card !p-3 text-sm"><input type="hidden" name="id" value={s.id} /><b>{s.assignments?.title}</b> · {s.profiles?.full_name}<p>{s.body}</p><input name="grade" type="number" defaultValue={s.grade ?? ""} placeholder="Grade" className="mr-2 field !w-auto !py-1" /><input name="feedback" placeholder="Feedback" className="mr-2 field !w-auto !py-1" /><SubmitButton className="btn !px-3 !py-1">Save grade</SubmitButton></form>)}
    </Shell>);
}
