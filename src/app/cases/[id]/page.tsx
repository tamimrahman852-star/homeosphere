import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Shell, inp } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import CaseSheetView, { AlertsBanner } from "@/components/CaseSheetView";
import { createClient } from "@/lib/supabase/server";
import { getConfig, loadState, siteLang, UUID_RE } from "@/lib/caseServer";
import { buildSheet, sanitizeState, tr } from "@/lib/caseEngine";
import { addFollowup, postMessage, reopenCase, saveClinician, sendToDoctor, setAppointment } from "../actions";
export const dynamic = "force-dynamic";

const STATUS: Record<string, [string, string]> = { none: ["ডাক্তারকে পাঠানো হয়নি", "Not sent to a doctor yet"], sent: ["ডাক্তারকে পাঠানো হয়েছে, পর্যালোচনার অপেক্ষায়", "Sent, waiting for review"], viewed: ["ডাক্তার কেসটি দেখেছেন", "Doctor has opened your case"], replied: ["ডাক্তার উত্তর দিয়েছেন", "Doctor replied"] };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const lang = await siteLang(), bn = lang === "bn", T = (b: string, e: string) => (bn ? b : e);
  const { data: c } = await supabase.from("patient_cases").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();

  // ---------- legacy (pre-engine) cases keep their original summary ----------
  if (!c.engine) {
    return (<Shell title={`Case summary ${c.id.slice(0, 8).toUpperCase()}`}><p className="text-xs">Status: {c.status} · {c.submitted_at && new Date(c.submitted_at).toLocaleString()}</p>
      <table className="mt-4 w-full text-sm"><tbody>{Array.isArray(c.questionnaire_snapshot) && (c.questionnaire_snapshot as any[]).map((q) => <tr key={q.id} className="border-b"><td className="py-1 pr-3 align-top font-medium">{q.label_bn}</td><td>{Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer ?? "")}</td></tr>)}</tbody></table>
      <p className="mt-6 text-xs">For clinician review only. Not a diagnosis or prescription.</p></Shell>);
  }
  if (c.status === "draft" && c.patient_id === user.id) redirect("/cases/new");

  const isOwner = c.patient_id === user.id;
  const { data: isDoctor } = await supabase.rpc("case_is_assigned_doctor", { p_case: id });
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isOwner && !isDoctor && !isAdmin) notFound();
  if (!isOwner) await supabase.rpc("log_case_access", { p_case: id });

  const { config } = await getConfig(supabase);
  const { state } = await loadState(supabase, id, lang);
  const sheet = buildSheet(config, sanitizeState(config, state), lang);
  const emergency = `${tr(config.engine.ui.emergency_call, lang)}: ${config.engine.emergency_number}`;
  const [{ data: msgs }, { data: appt }, { data: docs }] = await Promise.all([
    supabase.from("case_messages").select("id,author_role,body,created_at").eq("case_id", id).order("created_at"),
    c.appointment_id ? supabase.from("appointments").select("id,requested_at,status").eq("id", c.appointment_id).maybeSingle() : Promise.resolve({ data: null }),
    isOwner ? supabase.rpc("list_doctors") : Promise.resolve({ data: null }),
  ]);
  const doctorName = (docs as any[] | null)?.find((d) => d.user_id === c.doctor_id)?.full_name;
  const Thread = (
    <div className="space-y-2">
      {msgs?.map((m) => (
        <div key={m.id} className={`rounded-xl p-3 text-sm ${m.author_role === "doctor" ? "border border-teal-300 bg-teal-50 dark:bg-teal-900/20" : "border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40"}`}>
          <p className="text-xs font-semibold">{m.author_role === "doctor" ? T("ডাক্তার", "Doctor") : T("রোগী", "Patient")} · <span className="font-normal muted">{new Date(m.created_at).toLocaleString()}</span></p>
          <p className="mt-1 whitespace-pre-wrap break-words">{m.body}</p>
        </div>
      ))}
      {!msgs?.length && <p className="muted text-sm">{T("এখনো কোনো বার্তা নেই।", "No messages yet.")}</p>}
    </div>
  );
  const AppointmentBox = appt && (
    <div className="card !p-3 text-sm"><b>{T("অ্যাপয়েন্টমেন্ট", "Appointment")}</b>: {new Date(appt.requested_at).toLocaleString()} · <span className="badge">{appt.status}</span>
      {!isOwner && appt.status === "requested" && (
        <div className="mt-2 flex gap-2">{(["confirmed", "cancelled"] as const).map((s) => <form key={s} action={setAppointment}><input type="hidden" name="case" value={id} /><input type="hidden" name="appt" value={appt.id} /><input type="hidden" name="status" value={s} /><SubmitButton className={s === "confirmed" ? "btn btn-ok btn-sm" : "btn btn-danger btn-sm"}>{s === "confirmed" ? T("নিশ্চিত করুন", "Confirm") : T("বাতিল", "Decline")}</SubmitButton></form>)}</div>)}
      {!isOwner && appt.status === "confirmed" && <form action={setAppointment} className="mt-2"><input type="hidden" name="case" value={id} /><input type="hidden" name="appt" value={appt.id} /><input type="hidden" name="status" value="completed" /><SubmitButton className="btn-outline btn-sm">{T("সম্পন্ন হিসেবে চিহ্নিত করুন", "Mark completed")}</SubmitButton></form>}
    </div>
  );

  // ================= PATIENT VIEW =================
  if (isOwner) {
    const canReopen = c.status === "submitted" && c.doctor_status !== "replied";
    return (
      <Shell title={`${T("কেস", "Case")} #${id.slice(0, 8).toUpperCase()}`} wide>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm"><span className="badge">{c.status === "reviewed" ? T("পর্যালোচিত", "Reviewed") : T("জমা হয়েছে", "Submitted")}</span><span className="badge">{STATUS[c.doctor_status]?.[bn ? 0 : 1]}</span>{doctorName && <span>{T("ডা.", "Dr.")} <b>{doctorName}</b></span>}
          <span className="flex-1" />
          {canReopen && <form action={reopenCase}><input type="hidden" name="case" value={id} /><SubmitButton className="btn-outline btn-sm">{T("উত্তর সম্পাদনা করুন", "Edit my answers")}</SubmitButton></form>}</div>
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="space-y-3"><AlertsBanner sheet={sheet} lang={lang} cfgUi={{ emergency }} /><CaseSheetView sheet={sheet} lang={lang} caseId={id} /></div>
          <aside className="space-y-3 lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:self-start">
            {AppointmentBox}
            {c.doctor_status === "none" ? (
              <form action={sendToDoctor} className="card grid gap-2">
                <b>{T("নির্দিষ্ট ডাক্তারের কাছে পর্যালোচনার জন্য পাঠান", "Send to a specific doctor for review")}</b>
                <input type="hidden" name="case" value={id} />
                <select name="doctor" required className={inp} defaultValue=""><option value="" disabled>{T("ডাক্তার নির্বাচন করুন", "Choose a doctor")}</option>{(docs as any[] | null)?.map((d) => <option key={d.user_id} value={d.user_id}>{d.full_name}{d.qualification ? ` — ${d.qualification}` : ""}</option>)}</select>
                <label className="text-xs muted">{T("অ্যাপয়েন্টমেন্ট নিতে চাইলে সময় দিন (ঐচ্ছিক)", "Request an appointment (optional)")}<input type="datetime-local" name="when" className={`${inp} mt-1`} /></label>
                <textarea name="message" maxLength={4000} placeholder={T("ডাক্তারের জন্য বার্তা (ঐচ্ছিক)", "Message for the doctor (optional)")} className={inp} />
                <SubmitButton className="btn w-full">{T("পাঠান", "Send")}</SubmitButton>
                {!docs?.length && <p className="text-xs text-amber-700">{T("এখনো কোনো যাচাইকৃত ডাক্তার নেই।", "No verified doctors available yet.")}</p>}
                <p className="muted text-xs">{T("শুধু আপনার নির্বাচিত ডাক্তার এই কেস দেখতে পারবেন।", "Only the doctor you choose can open this case.")}</p>
              </form>
            ) : (
              <div className="card space-y-3"><b>{T("ডাক্তারের সঙ্গে যোগাযোগ", "Conversation with your doctor")}</b>{Thread}
                <form action={postMessage} className="grid gap-2"><input type="hidden" name="case" value={id} /><textarea name="body" required maxLength={4000} placeholder={T("বার্তা লিখুন", "Write a message")} className={inp} /><SubmitButton className="btn-outline">{T("পাঠান", "Send")}</SubmitButton></form></div>
            )}
            <p className="muted text-xs">{T("এটি রোগ নির্ণয় বা ওষুধের পরামর্শ নয়। জরুরি অবস্থায় ", "This is not a diagnosis or prescription. In an emergency ")}{emergency}</p>
          </aside>
        </div>
      </Shell>
    );
  }

  // ================= DOCTOR / ADMIN DASHBOARD =================
  const [{ data: prof }, { data: cd }, { data: fus }] = await Promise.all([
    supabase.from("profiles").select("full_name,phone").eq("id", c.patient_id).maybeSingle(),
    isDoctor ? supabase.from("case_clinician_data").select("data,private_notes,updated_at").eq("case_id", id).eq("practitioner_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("followups").select("id,note,due_at,created_at").eq("case_id", id).order("created_at", { ascending: false }),
  ]);
  const cdata = (cd?.data ?? {}) as Record<string, any>;
  const get = (code: string) => sheet.patient.find((r) => r.code === code)?.text;
  return (
    <Shell title={`${T("কেস ড্যাশবোর্ড", "Case dashboard")} #${id.slice(0, 8).toUpperCase()}`} wide>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="badge">{STATUS[c.doctor_status]?.[bn ? 0 : 1]}</span>{c.sent_at && <span className="muted">{T("পাঠানো", "Sent")}: {new Date(c.sent_at).toLocaleString()}</span>}
        <span className="flex-1" />
        {isDoctor && <Link href={`/cases/new?case=${id}`} className="btn-outline btn-sm">{T("উত্তর সম্পাদনা (অডিটযুক্ত)", "Edit answers (audited)")}</Link>}
        <Link href="/practitioner" className="btn-outline btn-sm">{T("সব কেস", "All cases")}</Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_400px]">
        <div className="space-y-3">
          <div className="card !p-3 text-sm"><b className="text-base">{get("p_name") ?? prof?.full_name ?? "—"}</b>
            <p className="muted">{[get("p_age") && `${get("p_age")} ${T("বছর", "yrs")}`, get("p_sex"), prof?.phone ?? get("p_phone"), get("p_occupation")].filter(Boolean).join(" · ")}</p>
            {get("p_address") && <p className="muted">{get("p_address")}</p>}{get("p_emergency_contact") && <p className="muted">{T("জরুরি যোগাযোগ", "Emergency contact")}: {get("p_emergency_contact")}</p>}</div>
          <AlertsBanner sheet={sheet} lang={lang} cfgUi={{ emergency }} />
          {c.meta?.override === "emergency_alert" && <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{T("রোগী জরুরি সতর্কতার কারণে সব প্রশ্ন শেষ না করেই কেস পাঠিয়েছেন।", "The patient sent this case early because of an emergency alert; some questions are unanswered.")}</p>}
          {sheet.missing.length > 0 && <details className="card !p-3 text-sm" open><summary className="cursor-pointer font-semibold text-amber-700">{T("অসম্পূর্ণ তথ্য", "Missing information")} ({sheet.missing.length})</summary><ul className="mt-2 list-disc pl-5">{sheet.missing.map((m, i) => <li key={i}>{m.prompt} <span className="muted text-xs">· {m.section}</span></li>)}</ul></details>}
          <CaseSheetView sheet={sheet} lang={lang} caseId={id} />
        </div>
        <aside className="space-y-3 lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:self-start lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
          {AppointmentBox}
          {isDoctor && (
            <div className="card space-y-3"><b>{T("রোগীকে উত্তর দিন", "Reply to patient")}</b>{Thread}
              <form action={postMessage} className="grid gap-2"><input type="hidden" name="case" value={id} /><textarea name="body" required maxLength={4000} placeholder={T("আপনার পর্যালোচনা ও নির্দেশনা লিখুন", "Write your review and advice")} className={`${inp} min-h-[110px]`} /><SubmitButton className="btn">{T("উত্তর পাঠান", "Send reply")}</SubmitButton></form></div>
          )}
          {isDoctor && (
            <form action={saveClinician} className="card grid gap-3"><input type="hidden" name="case" value={id} />
              <b>{T("চিকিৎসকের নোট ও মূল্যায়ন (শুধু আপনি দেখতে পারবেন)", "Doctor's notes & clinical assessment (private to you)")}</b>
              <label className="text-sm">{T("ব্যক্তিগত নোট", "Private notes")}<textarea name="private_notes" defaultValue={cd?.private_notes ?? ""} className={`${inp} mt-1 min-h-[80px]`} /></label>
              {config.clinician_only.sections.filter((s) => s.enabled !== false).map((s) => (
                <fieldset key={s.id} className="space-y-2"><legend className="text-sm font-semibold text-teal-800 dark:text-teal-300">{tr(s.title, lang)}</legend>
                  {s.questions.filter((q) => q.enabled !== false).map((q) => <label key={q.id} className="block text-xs muted">{tr(q.prompt, lang)}<textarea name={`q_${q.id}`} defaultValue={cdata[q.id] ?? ""} className={`${inp} mt-1 text-sm text-inherit`} /></label>)}
                  {s.id.includes("medication") && (config.medication_safety_review?.checks ?? []).map((k: string) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" name="med_check" value={k} defaultChecked={(cdata.med_checks ?? []).includes(k)} />{k.replace(/_/g, " ")}</label>)}
                </fieldset>))}
              <p className="muted text-xs">{T("এআই রোগ নির্ণয় বা ওষুধ সুপারিশ বন্ধ আছে। সব সিদ্ধান্ত চিকিৎসকের।", "AI diagnosis and prescribing are disabled. All clinical decisions are yours.")}</p>
              <SubmitButton className="btn">{T("নোট সংরক্ষণ", "Save notes")}</SubmitButton></form>
          )}
          <div className="card space-y-2"><b>{T("ফলো-আপের ইতিহাস", "Follow-up history")}</b>
            {fus?.map((f) => <p key={f.id} className="rounded-lg bg-slate-50 p-2 text-sm dark:bg-slate-800/40">{f.note}{f.due_at && <span className="muted"> · {T("তারিখ", "due")} {new Date(f.due_at).toLocaleDateString()}</span>}</p>)}
            {!fus?.length && <p className="muted text-sm">{T("কোনো ফলো-আপ নেই।", "No follow-ups yet.")}</p>}
            {isDoctor && <form action={addFollowup} className="grid gap-2"><input type="hidden" name="case" value={id} /><input name="note" required placeholder={T("ফলো-আপ নোট", "Follow-up note")} className={inp} /><input type="datetime-local" name="due" className={inp} /><SubmitButton className="btn-outline">{T("ফলো-আপ যোগ", "Add follow-up")}</SubmitButton></form>}</div>
        </aside>
      </div>
    </Shell>
  );
}
