import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Shell, inp } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { CourseFields } from "../CourseFields";
import { addField, assignTeacher, deleteCourse, moveField, removeField, removeTeacher, reviewAdmission, reviewPayment, saveCourse, toggleField } from "../actions";
export const dynamic = "force-dynamic";
const H = ({ id, extra }: { id: string; extra?: Record<string, string> }) => <><input type="hidden" name="id" value={id} />{Object.entries(extra ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</>;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const { data: c } = await supabase.from("courses").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: fields }, { data: team }, { data: adms }, { data: teachers }] = await Promise.all([
    supabase.from("course_form_fields").select("*").eq("course_id", id).order("sort_order"),
    supabase.rpc("course_instructors", { p_course: id }),
    supabase.from("admissions").select("id,status,name_en,whatsapp,college_name,form_data,education_snapshot,profile_snapshot,rejection_reason,created_at,student_id,invoices(id,amount,status,payments(id,method,sender_number,transaction_id,status))").eq("course_id", id).order("created_at", { ascending: false }),
    supabase.from("user_roles").select("user_id,roles!inner(code),profiles(full_name)").eq("roles.code", "teacher"),
  ]);
  const assigned = new Set((team as any[] | null)?.map((t) => t.teacher_id));
  const { count: enrolled } = await supabase.from("enrollments").select("student_id", { count: "exact", head: true }).eq("course_id", id);
  const { data: seatsLeft } = await supabase.rpc("course_seats_left", { p_course: id });
  return (
    <Shell title={c.title} wide>
      <p className="mb-4 text-sm"><Link className="link" href="/admin/courses">← All courses</Link> · <Link className="link" href={`/courses/${id}`}>View public page</Link> · Enrolled: <b>{enrolled ?? 0}</b>{seatsLeft !== null && seatsLeft !== undefined && <> · Seats left: <b>{seatsLeft as number}</b></>}</p>
      <form action={saveCourse} className="card mb-6 grid gap-3"><input type="hidden" name="id" value={id} /><b className="text-base">Course details</b><CourseFields c={c} /><SubmitButton className="btn w-full">Save course</SubmitButton></form>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <section className="card text-sm"><b className="text-base">Instructors</b>
          <ul className="mt-2 space-y-1">{(team as any[] | null)?.map((t) => <li key={t.teacher_id} className="flex items-center justify-between gap-2"><span>{t.full_name}</span><form action={removeTeacher}><input type="hidden" name="course" value={id} /><input type="hidden" name="teacher" value={t.teacher_id} /><SubmitButton className="btn-outline btn-sm">Remove</SubmitButton></form></li>)}{!team?.length && <li className="muted">No instructor assigned.</li>}</ul>
          <form action={assignTeacher} className="mt-3 flex gap-2"><input type="hidden" name="course" value={id} /><select name="teacher" required className={inp} defaultValue=""><option value="" disabled>Select an approved teacher</option>{(teachers as any[] | null)?.filter((t) => !assigned.has(t.user_id)).map((t) => <option key={t.user_id} value={t.user_id}>{t.profiles?.full_name ?? t.user_id}</option>)}</select><SubmitButton className="btn">Assign</SubmitButton></form>
          <p className="muted mt-2 text-xs">Teachers appear here after their application is approved (Admin → Applications).</p></section>

        <section className="card text-sm"><b className="text-base">Application form</b>
          <p className="muted mt-1 text-xs">Always collected: personal details, contact, address and education history. Add course-specific questions below.</p>
          <ul className="mt-2 space-y-2">{fields?.map((f, i) => (
            <li key={f.id} className={`rounded-xl border border-slate-200 p-2 dark:border-slate-700 ${f.is_active ? "" : "opacity-50"}`}><div className="flex flex-wrap items-center justify-between gap-2"><span><b>{f.label_en ?? f.label_bn}</b> <span className="muted text-xs">({f.field_key} · {f.type}{f.required ? " · required" : ""})</span>{f.type === "select" && <span className="muted block text-xs">{(f.options as string[]).join(", ")}</span>}</span>
              <span className="flex gap-1">{(["up", "down"] as const).map((d) => <form key={d} action={moveField}><input type="hidden" name="course" value={id} /><H id={f.id} extra={{ dir: d }} /><SubmitButton className="btn-outline btn-sm" disabled={(d === "up" && i === 0) || (d === "down" && i === (fields?.length ?? 1) - 1)}>{d === "up" ? "↑" : "↓"}</SubmitButton></form>)}
                <form action={toggleField}><input type="hidden" name="course" value={id} /><H id={f.id} extra={{ active: String(f.is_active) }} /><SubmitButton className="btn-outline btn-sm">{f.is_active ? "Disable" : "Enable"}</SubmitButton></form>
                <form action={removeField}><input type="hidden" name="course" value={id} /><H id={f.id} /><SubmitButton className="btn btn-danger btn-sm">Delete</SubmitButton></form></span></div></li>))}
            {!fields?.length && <li className="muted">No extra questions.</li>}</ul>
          <form action={addField} className="mt-3 grid gap-2 sm:grid-cols-2"><input type="hidden" name="course" value={id} />
            <input name="label_en" required placeholder="Question (English)" className={inp} /><input name="label_bn" placeholder="প্রশ্ন (বাংলা)" className={inp} />
            <input name="field_key" required placeholder="key_e.g._batch" pattern="[a-z0-9_]{2,40}" className={inp} /><select name="type" className={inp}>{["text", "textarea", "number", "date", "phone", "select"].map((x) => <option key={x}>{x}</option>)}</select>
            <input name="options" placeholder="Options for choice, comma separated" className={`${inp} sm:col-span-2`} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="required" /> Required</label><SubmitButton className="btn">Add question</SubmitButton></form></section>
      </div>

      <h2 className="section-title">Applications ({adms?.length ?? 0})</h2>
      <div className="space-y-3">{adms?.map((a: any) => {
        const inv = Array.isArray(a.invoices) ? a.invoices[0] : a.invoices, pays: any[] = inv?.payments ?? [], pend = pays.find((p) => p.status === "pending");
        return (
          <div key={a.id} className="card text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><b>{a.name_en}</b><span className="flex gap-2"><span className="badge">{a.status}</span><span className="badge">invoice: {inv?.status} ৳{inv?.amount}</span></span></div>
            <p className="muted mt-1">{a.whatsapp} · {a.college_name ?? "—"} · applied {new Date(a.created_at).toLocaleDateString()}</p>
            <details className="mt-2"><summary className="link cursor-pointer text-xs">Full application</summary>
              <dl className="mt-2 grid gap-1 text-xs sm:grid-cols-2">{Object.entries(a.profile_snapshot ?? {}).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="muted inline">{k.replace(/_/g, " ")}: </dt><dd className="inline">{String(v)}</dd></div>)}{Object.entries(a.form_data ?? {}).map(([k, v]) => <div key={k}><dt className="muted inline">{k.replace(/_/g, " ")}: </dt><dd className="inline">{String(v)}</dd></div>)}</dl>
              {Array.isArray(a.education_snapshot) && <table className="mt-2 w-full text-left text-xs"><thead><tr className="muted"><th>Level</th><th>Institute</th><th>Board/University</th><th>Group</th><th>Year</th><th>Result</th></tr></thead><tbody>{a.education_snapshot.map((e: any, i: number) => <tr key={i} className="border-t border-slate-100 dark:border-slate-800"><td>{e.level}</td><td>{e.institute}</td><td>{e.board}</td><td>{e.group}</td><td>{e.year}</td><td>{e.gpa}</td></tr>)}</tbody></table>}</details>
            {pend && <div className="mt-2 rounded-xl bg-amber-50 p-2 text-xs dark:bg-amber-900/20">Payment awaiting verification: {pend.method} · {pend.sender_number} · txn <b>{pend.transaction_id}</b>
              <form action={reviewPayment} className="mt-1 flex gap-2"><input type="hidden" name="course" value={id} /><input type="hidden" name="id" value={pend.id} /><SubmitButton name="ok" value="1" className="btn btn-ok btn-sm">Verify payment</SubmitButton><SubmitButton name="ok" value="0" className="btn btn-danger btn-sm">Reject payment</SubmitButton></form></div>}
            {a.status === "rejected" && <p className="mt-2 text-red-700">Rejected: {a.rejection_reason}</p>}
            {a.status !== "approved" && <div className="mt-3 flex flex-wrap items-start gap-2">
              <form action={reviewAdmission}><input type="hidden" name="course" value={id} /><input type="hidden" name="id" value={a.id} /><input type="hidden" name="ok" value="1" /><SubmitButton className="btn btn-ok btn-sm" disabled={inv?.status !== "paid"}>Approve &amp; enrol</SubmitButton></form>
              {inv?.status !== "paid" && <span className="muted self-center text-xs">Approval needs a verified payment.</span>}
              {a.status === "submitted" && <form action={reviewAdmission} className="flex min-w-[240px] flex-1 gap-2"><input type="hidden" name="course" value={id} /><input type="hidden" name="id" value={a.id} /><input type="hidden" name="ok" value="0" /><input name="reason" required minLength={3} placeholder="Rejection reason" className={inp} /><SubmitButton className="btn btn-danger btn-sm">Reject</SubmitButton></form>}</div>}
          </div>);
      })}{!adms?.length && <p className="empty">No applications yet.</p>}</div>

      <form action={deleteCourse} className="mt-8"><input type="hidden" name="id" value={id} /><SubmitButton className="btn btn-danger btn-sm">Delete course (only if no applications)</SubmitButton></form>
    </Shell>
  );
}
