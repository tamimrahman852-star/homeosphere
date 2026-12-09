"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";

async function guard() {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  return supabase;
}
const t = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const nul = (fd: FormData, k: string) => t(fd, k) || null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function done(back: string, err: { message: string } | null | string, ok: string) {
  await flash(err ? "error" : "success", err ? (typeof err === "string" ? err : err.message) : ok);
  redirect(back);
}

export async function saveCourse(fd: FormData) {
  const supabase = await guard();
  const id = t(fd, "id"), back = id ? `/admin/courses/${id}` : "/admin/courses";
  const fee = Number(t(fd, "fee") || 0), seats = t(fd, "seats") ? Number(t(fd, "seats")) : null;
  const start = nul(fd, "start_date"), end = nul(fd, "end_date");
  if (t(fd, "title").length < 3) return done(back, "Title must be at least 3 characters", "");
  if (!(fee >= 0) || (seats !== null && !(seats > 0))) return done(back, "Fee must be 0 or more, and seats must be a positive number", "");
  if (start && end && end < start) return done(back, "End date cannot be before the start date", "");
  const row = {
    title: t(fd, "title"), subtitle: nul(fd, "subtitle"), description: nul(fd, "description"), category: nul(fd, "category"), level: nul(fd, "level"),
    mode: t(fd, "mode") || "online", duration_text: nul(fd, "duration_text"), start_date: start, end_date: end, schedule_text: nul(fd, "schedule_text"),
    seats, fee, requirements: nul(fd, "requirements"), outcomes: nul(fd, "outcomes"), application_deadline: nul(fd, "application_deadline"),
    admissions_open: fd.get("admissions_open") === "on", auto_approve: fd.get("auto_approve") === "on", is_published: fd.get("is_published") === "on",
  };
  if (id) {
    const { error } = await supabase.from("courses").update(row).eq("id", id);
    return done(back, error, "Course saved");
  }
  const { data, error } = await supabase.from("courses").insert(row).select("id").single();
  if (error || !data) return done(back, error ?? "Could not create", "");
  await flash("success", "Course created. Now add the application form fields and instructors.");
  redirect(`/admin/courses/${data.id}`);
}

export async function deleteCourse(fd: FormData) {
  const supabase = await guard();
  const id = t(fd, "id");
  const { count } = await supabase.from("admissions").select("id", { count: "exact", head: true }).eq("course_id", id);
  if (count) return done(`/admin/courses/${id}`, `This course has ${count} application(s). Unpublish it instead of deleting.`, "");
  const { error } = await supabase.from("courses").delete().eq("id", id);
  return done("/admin/courses", error, "Course deleted");
}

export async function addField(fd: FormData) {
  const supabase = await guard();
  const course = t(fd, "course"), back = `/admin/courses/${course}`;
  const key = t(fd, "field_key").toLowerCase().replace(/[^a-z0-9_]/g, "_");
  const type = t(fd, "type");
  const options = type === "select" ? t(fd, "options").split(",").map((x) => x.trim()).filter(Boolean) : [];
  if (!UUID.test(course) || !/^[a-z0-9_]{2,40}$/.test(key)) return done(back, "Field key: 2-40 letters, digits or underscore", "");
  if (type === "select" && options.length < 2) return done(back, "A choice field needs at least two options (comma separated)", "");
  const { count } = await supabase.from("course_form_fields").select("id", { count: "exact", head: true }).eq("course_id", course);
  const { error } = await supabase.from("course_form_fields").insert({ course_id: course, field_key: key, label_bn: t(fd, "label_bn") || t(fd, "label_en"), label_en: nul(fd, "label_en"), type, required: fd.get("required") === "on", options, sort_order: (count ?? 0) + 1 });
  return done(back, error?.message.includes("duplicate") ? "A field with this key already exists" : error, "Field added");
}
export async function toggleField(fd: FormData) {
  const supabase = await guard();
  const { error } = await supabase.from("course_form_fields").update({ is_active: t(fd, "active") !== "true" }).eq("id", t(fd, "id"));
  return done(`/admin/courses/${t(fd, "course")}`, error, "Updated");
}
export async function removeField(fd: FormData) {
  const supabase = await guard();
  const { error } = await supabase.from("course_form_fields").delete().eq("id", t(fd, "id"));
  return done(`/admin/courses/${t(fd, "course")}`, error, "Field removed");
}
export async function moveField(fd: FormData) {
  const supabase = await guard();
  const course = t(fd, "course"), id = t(fd, "id"), d = t(fd, "dir") === "up" ? -1 : 1;
  const { data: fields } = await supabase.from("course_form_fields").select("id,sort_order").eq("course_id", course).order("sort_order");
  const list = fields ?? [], i = list.findIndex((f) => f.id === id), j = i + d;
  if (i >= 0 && j >= 0 && j < list.length) {
    await supabase.from("course_form_fields").update({ sort_order: list[j].sort_order }).eq("id", list[i].id);
    await supabase.from("course_form_fields").update({ sort_order: list[i].sort_order === list[j].sort_order ? list[i].sort_order + d : list[i].sort_order }).eq("id", list[j].id);
  }
  redirect(`/admin/courses/${course}`);
}
export async function assignTeacher(fd: FormData) {
  const supabase = await guard();
  const course = t(fd, "course");
  const { error } = await supabase.from("course_teachers").insert({ course_id: course, teacher_id: t(fd, "teacher") });
  return done(`/admin/courses/${course}`, error?.message.includes("duplicate") ? "Already assigned" : error, "Instructor assigned");
}
export async function removeTeacher(fd: FormData) {
  const supabase = await guard();
  const { error } = await supabase.from("course_teachers").delete().eq("course_id", t(fd, "course")).eq("teacher_id", t(fd, "teacher"));
  return done(`/admin/courses/${t(fd, "course")}`, error, "Instructor removed");
}
export async function reviewAdmission(fd: FormData) {
  const supabase = await createClient();
  const ok = t(fd, "ok") === "1", reason = t(fd, "reason");
  if (!ok && reason.length < 3) return done(`/admin/courses/${t(fd, "course")}`, "Please write a rejection reason", "");
  const { error } = await supabase.rpc("review_admission", { p_adm: t(fd, "id"), p_ok: ok, p_reason: reason || null });
  return done(`/admin/courses/${t(fd, "course")}`, error, ok ? "Approved and enrolled" : "Application rejected");
}
export async function reviewPayment(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_payment", { p_payment: t(fd, "id"), p_ok: t(fd, "ok") === "1" });
  return done(`/admin/courses/${t(fd, "course")}`, error, t(fd, "ok") === "1" ? "Payment verified" : "Payment rejected");
}
