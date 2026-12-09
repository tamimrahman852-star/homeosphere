"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { getConfig, loadState, UUID_RE } from "@/lib/caseServer";
import { buildFlow, buildSheet, computeAlerts, consentBlocked, missingRequired, sanitizeState, qSteps, isAnswered, type Config } from "@/lib/caseEngine";

type Res = { ok: boolean; error?: string; missing?: string[] };

/** Validates on the server with the live config, then freezes a bilingual snapshot. */
export async function submitCase(caseId: string, emergency = false, send?: { doctor: string; when?: string; message?: string }): Promise<Res> {
  if (!UUID_RE.test(caseId)) return { ok: false, error: "Invalid case" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { data: c } = await supabase.from("patient_cases").select("id,status,patient_id").eq("id", caseId).eq("patient_id", user.id).maybeSingle();
  if (!c || c.status !== "draft") return { ok: false, error: "This case can no longer be submitted." };
  const { config, version } = await getConfig(supabase);
  const loaded = await loadState(supabase, caseId, "bn");
  const state = sanitizeState(config, loaded.state);
  if (consentBlocked(config, state) || state.answers.global?.consent_001 !== "yes") return { ok: false, error: "Consent is required." };
  const steps = buildFlow(config, state);
  const alerts = computeAlerts(config, state, steps);
  const missing = missingRequired(config, state, steps);
  if (missing.length && !(emergency && alerts.length)) return { ok: false, error: "Required questions are missing.", missing: missing.map((s) => s.q.prompt.en) };
  if (emergency && alerts.length) state.meta.override = "emergency_alert";
  const snapshot = { v: 2, config_version: version, emergency_override: !!state.meta.override, sheet: { bn: buildSheet(config, state, "bn"), en: buildSheet(config, state, "en") } };
  const { error } = await supabase.from("patient_cases").update({
    status: "submitted", submitted_at: new Date().toISOString(), questionnaire_snapshot: snapshot, alerts, engine: true, config_version: version, meta: state.meta, updated_at: new Date().toISOString(),
  }).eq("id", caseId).eq("patient_id", user.id).eq("status", "draft");
  if (error) return { ok: false, error: error.message };
  if (send?.doctor) {
    if (!UUID_RE.test(send.doctor)) return { ok: true, error: "Case submitted, but the doctor selection was invalid. Please choose a doctor on the case page." };
    let when: string | null = null;
    if (send.when) { const d = new Date(send.when); if (!isNaN(+d) && d > new Date()) when = d.toISOString(); }
    const r = await supabase.rpc("send_case_to_doctor", { p_case: caseId, p_doctor: send.doctor, p_when: when, p_message: (send.message ?? "").slice(0, 4000) });
    if (r.error) { await flash("error", "Case submitted, but sending to the doctor failed: " + r.error.message); revalidatePath("/cases"); return { ok: true }; }
    await flash("success", "Case submitted and sent to your doctor / কেস জমা হয়ে ডাক্তারের কাছে গেছে");
  } else await flash("success", "Case submitted / কেস জমা হয়েছে");
  revalidatePath("/cases");
  return { ok: true };
}

export async function reopenCase(fd: FormData) {
  const id = String(fd.get("case"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("reopen_case", { p_case: id });
  if (error) { await flash("error", error.message); redirect(`/cases/${id}`); }
  redirect(`/cases/new?case=${id}`);
}

export async function sendToDoctor(fd: FormData) {
  const id = String(fd.get("case")), doctor = String(fd.get("doctor") ?? "");
  const supabase = await createClient();
  if (!UUID_RE.test(doctor)) { await flash("error", "Please choose a doctor / ডাক্তার নির্বাচন করুন"); redirect(`/cases/${id}`); }
  const whenRaw = String(fd.get("when") ?? "");
  let when: string | null = null;
  if (whenRaw) { const d = new Date(whenRaw); if (isNaN(+d) || d < new Date()) { await flash("error", "Appointment time must be in the future"); redirect(`/cases/${id}`); } when = d.toISOString(); }
  const { error } = await supabase.rpc("send_case_to_doctor", { p_case: id, p_doctor: doctor, p_when: when, p_message: String(fd.get("message") ?? "").slice(0, 4000) });
  await flash(error ? "error" : "success", error ? error.message : when ? "Case sent and appointment requested / কেস পাঠানো হয়েছে ও অ্যাপয়েন্টমেন্ট চাওয়া হয়েছে" : "Case sent to your doctor / কেস ডাক্তারের কাছে পাঠানো হয়েছে");
  redirect(`/cases/${id}`);
}

export async function postMessage(fd: FormData) {
  const id = String(fd.get("case")), body = String(fd.get("body") ?? "").trim().slice(0, 4000);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!body) { await flash("error", "Message is empty"); redirect(`/cases/${id}`); }
  const { data: isOwner } = await supabase.rpc("case_is_owner", { p_case: id });
  const { error } = await supabase.from("case_messages").insert({ case_id: id, author_id: user.id, author_role: isOwner ? "patient" : "doctor", body });
  await flash(error ? "error" : "success", error ? "Could not send: " + error.message : isOwner ? "Message sent" : "Reply sent to patient / রোগীকে উত্তর পাঠানো হয়েছে");
  redirect(`/cases/${id}`);
}

export async function saveClinician(fd: FormData) {
  const id = String(fd.get("case"));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { config } = await getConfig(supabase);
  const data: Record<string, string> = {};
  for (const s of config.clinician_only.sections) for (const q of s.questions) if (q.enabled !== false) { const v = String(fd.get("q_" + q.id) ?? "").trim().slice(0, 5000); if (v) data[q.id] = v; }
  const checks = fd.getAll("med_check").map(String).slice(0, 20);
  const { error } = await supabase.from("case_clinician_data").upsert({ case_id: id, practitioner_id: user.id, data: { ...data, med_checks: checks }, private_notes: String(fd.get("private_notes") ?? "").slice(0, 8000), updated_at: new Date().toISOString() });
  await flash(error ? "error" : "success", error ? error.message : "Clinical notes saved / নোট সংরক্ষিত");
  redirect(`/cases/${id}`);
}

export async function addFollowup(fd: FormData) {
  const id = String(fd.get("case"));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const due = String(fd.get("due") || "");
  const { error } = await supabase.from("followups").insert({ case_id: id, practitioner_id: user.id, note: String(fd.get("note") ?? "").slice(0, 4000), due_at: due ? new Date(due).toISOString() : null });
  await flash(error ? "error" : "success", error ? error.message : "Follow-up added");
  redirect(`/cases/${id}`);
}

export async function setAppointment(fd: FormData) {
  const id = String(fd.get("case")), appt = String(fd.get("appt")), status = String(fd.get("status"));
  const supabase = await createClient();
  if (!["confirmed", "cancelled", "completed"].includes(status)) redirect(`/cases/${id}`);
  const { error } = await supabase.from("appointments").update({ status }).eq("id", appt);
  await flash(error ? "error" : "success", error ? error.message : `Appointment ${status}`);
  redirect(`/cases/${id}`);
}
