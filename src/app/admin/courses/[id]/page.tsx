import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Shell, inp } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { CourseFields } from "../CourseFields";
import AdminTabs from "@/components/AdminTabs";
import { addField, assignTeacher, deleteCourse, moveField, removeField, removeTeacher, saveCourse, toggleField } from "../actions";
export const dynamic = "force-dynamic";
const H = ({ id, extra }: { id: string; extra?: Record<string, string> }) => <><input type="hidden" name="id" value={id} />{Object.entries(extra ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</>;

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const tab = ["details", "team", "form"].includes((await searchParams).t ?? "") ? (await searchParams).t! : "details";
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const { data: c } = await supabase.from("courses").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: fields }, { data: team }, { data: teachers }] = await Promise.all([
    supabase.from("course_form_fields").select("*").eq("course_id", id).order("sort_order"),
    supabase.rpc("course_instructors", { p_course: id }),
    supabase.from("user_roles").select("user_id,roles!inner(code),profiles(full_name)").eq("roles.code", "teacher"),
  ]);
  const assigned = new Set((team as any[] | null)?.map((t) => t.teacher_id));
  const [{ count: enrolled }, { count: pending }, { count: total }, { data: seatsLeft }] = await Promise.all([
    supabase.from("enrollments").select("student_id", { count: "exact", head: true }).eq("course_id", id),
    supabase.from("admissions").select("id", { count: "exact", head: true }).eq("course_id", id).eq("status", "submitted"),
    supabase.from("admissions").select("id", { count: "exact", head: true }).eq("course_id", id),
    supabase.rpc("course_seats_left", { p_course: id }),
  ]);
  const sub = [["details", "Details"], ["team", `Instructors (${team?.length ?? 0})`], ["form", `Application form (${fields?.length ?? 0})`]];
  return (
    <Shell title={c.title} wide>
      <AdminTabs active="courses" />
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"><Link className="link" href="/admin/courses">← All courses</Link><Link className="link" href={`/courses/${id}`}>Public page</Link>
        <Link className="link font-semibold" href={`/admin/admissions?course=${id}&status=all`}>Applications: {total ?? 0}{!!pending && <span className="ml-1 rounded-full bg-amber-500 px-1.5 text-xs text-white">{pending} pending</span>}</Link>
        <span>Enrolled: <b>{enrolled ?? 0}</b></span>{seatsLeft !== null && seatsLeft !== undefined && <span>Seats left: <b>{seatsLeft as number}</b></span>}</div>
      <div className="mb-4 flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-2 dark:border-slate-800">{sub.map(([k, l]) => <Link key={k} href={`/admin/courses/${id}?t=${k}`} className={`${tab === k ? "btn" : "btn-outline"} btn-sm shrink-0`}>{l}</Link>)}</div>

      {tab === "details" && <>
        <form action={saveCourse} className="card mb-6 grid gap-3"><input type="hidden" name="id" value={id} /><CourseFields c={c} /><SubmitButton className="btn w-full">Save course</SubmitButton></form>
        <form action={deleteCourse}><input type="hidden" name="id" value={id} /><SubmitButton className="btn btn-danger btn-sm">Delete course (only if no applications)</SubmitButton></form></>}

      {tab === "team" && <section className="card text-sm"><b className="text-base">Instructors</b>
        <ul className="mt-2 space-y-1">{(team as any[] | null)?.map((t) => <li key={t.teacher_id} className="flex items-center justify-between gap-2"><span>{t.full_name}</span><form action={removeTeacher}><input type="hidden" name="course" value={id} /><input type="hidden" name="teacher" value={t.teacher_id} /><SubmitButton className="btn-outline btn-sm">Remove</SubmitButton></form></li>)}{!team?.length && <li className="muted">No instructor assigned.</li>}</ul>
        <form action={assignTeacher} className="mt-3 flex gap-2"><input type="hidden" name="course" value={id} /><select name="teacher" required className={inp} defaultValue=""><option value="" disabled>Select an approved teacher</option>{(teachers as any[] | null)?.filter((t) => !assigned.has(t.user_id)).map((t) => <option key={t.user_id} value={t.user_id}>{t.profiles?.full_name ?? t.user_id}</option>)}</select><SubmitButton className="btn">Assign</SubmitButton></form>
        <p className="muted mt-2 text-xs">Teachers appear here after their application is approved (Admin → Applications).</p></section>}

      {tab === "form" && <section className="card text-sm"><b className="text-base">Application form</b>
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
          <input name="options" placeholder="Options for choice, comma separated" className={`${inp} sm:col-span-2`} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="required" /> Required</label><SubmitButton className="btn">Add question</SubmitButton></form></section>}
    </Shell>
  );
}
