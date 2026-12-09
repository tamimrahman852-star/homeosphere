"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, CloudOff, Loader2, Plus, Save, Trash2 } from "lucide-react";
import {
  buildFlow, computeAlerts, consentBlocked, effectiveOptions, isAnswered, isSkipped, missingRequired, newComplaint, OTHER, qSteps, SKIP_VALUE,
  selectedOther, sectionTitle, tr, ui, unackedAlerts, validateStep, fmtAnswer,
  type Config, type Lang, type Q, type State, type Step,
} from "@/lib/caseEngine";
import { clearLocal, loadLocal, saveLocal } from "@/lib/localDraft";
import { submitCase } from "@/app/cases/actions";

type QStep = Extract<Step, { kind: "q" }>;
const opt = (on: boolean) => `flex w-full items-center gap-3 rounded-xl border p-3 text-left text-sm transition ${on ? "border-teal-600 bg-teal-50 font-semibold dark:bg-teal-900/30" : "border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50"}`;

export default function CaseEngine({ config: cfg, caseId, userId, initial, serverUpdatedAt, mode, doctors = [] }: {
  config: Config; caseId: string; userId: string; initial: State; serverUpdatedAt: string | null; mode: "patient" | "doctor"; doctors?: { user_id: string; full_name: string; qualification?: string | null }[];
}) {
  const router = useRouter();
  const [st, setSt] = useState<State>(initial);
  const [status, setStatus] = useState<"saved" | "saving" | "offline" | "error">("saved");
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [doctor, setDoctor] = useState(""), [when, setWhen] = useState(""), [note, setNote] = useState("");
  const lang: Lang = st.lang;
  const t = (k: string) => ui(cfg, k, lang);

  const steps = useMemo(() => buildFlow(cfg, st), [cfg, st]);
  const flowQ = useMemo(() => qSteps(steps), [steps]);
  const alerts = useMemo(() => computeAlerts(cfg, st, steps), [cfg, st, steps]);
  const pending = unackedAlerts(alerts, st);
  const blocked = consentBlocked(cfg, st);

  // ---- current step (survives branch recalculation) ----
  const [key, setKey] = useState<string>(() => (mode === "doctor" ? "review" : initial.meta.step ?? ""));
  const lastIdx = useRef(0);
  const idx = Math.max(0, steps.findIndex((s) => s.key === key));
  const found = steps.some((s) => s.key === key);
  const cur = found ? steps[idx] : steps[Math.min(lastIdx.current, steps.length - 1)];
  useEffect(() => { if (found) lastIdx.current = idx; else if (cur) setKey(cur.key); }, [found, idx, cur]);

  // ---- autosave ----
  const dirty = useRef(false), rev = useRef(0), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), localTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stRef = useRef(st); stRef.current = st;
  const first = useRef(true);
  const flush = useCallback(async (keepalive = false): Promise<boolean> => {
    clearTimeout(timer.current);
    if (!dirty.current) return true;
    const snap = stRef.current, r0 = rev.current;
    setStatus("saving");
    try {
      const r = await fetch(`/api/cases/${caseId}/draft`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(snap), keepalive });
      if (r.status === 401) { setErr(lang === "bn" ? "সেশন শেষ হয়েছে। আবার লগইন করুন; আপনার উত্তর এই ডিভাইসে সংরক্ষিত আছে।" : "Session expired. Please sign in again; your answers are kept on this device."); throw new Error("401"); }
      if (!r.ok) throw new Error(String(r.status));
      if (rev.current === r0) { dirty.current = false; saveLocal(userId, caseId, { state: snap, synced: true, at: Date.now() }); }
      else timer.current = setTimeout(() => flush(), 300);
      setStatus("saved");
      return true;
    } catch {
      setStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error");
      timer.current = setTimeout(() => flush(), 5000);
      return false;
    }
  }, [caseId, userId, lang]);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    dirty.current = true; rev.current++;
    clearTimeout(localTimer.current);
    localTimer.current = setTimeout(() => saveLocal(userId, caseId, { state: stRef.current, synced: false, at: Date.now() }), 200);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(), 900);
  }, [st, userId, caseId, flush]);

  // draft recovery: unsent local edits newer than the server copy win
  useEffect(() => {
    let alive = true;
    loadLocal(userId, caseId).then((l) => {
      if (!alive || !l || l.synced) return;
      if (l.at > (serverUpdatedAt ? Date.parse(serverUpdatedAt) : 0)) {
        first.current = false; setSt(l.state); setNotice(t("draft_restored"));
        setKey(l.state.meta.step ?? "");
      }
    });
    const online = () => flush();
    const hide = () => { if (document.visibilityState === "hidden" && dirty.current) flush(true); };
    const unload = (e: BeforeUnloadEvent) => { if (dirty.current) { flush(true); e.preventDefault(); } };
    window.addEventListener("online", online); document.addEventListener("visibilitychange", hide); const ph = () => { if (dirty.current) flush(true); }; window.addEventListener("pagehide", ph); window.addEventListener("beforeunload", unload);
    return () => { alive = false; window.removeEventListener("online", online); document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", ph); window.removeEventListener("beforeunload", unload); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- mutations ----
  const go = (k: string) => { setErr(null); setKey(k); setSt((p) => ({ ...p, meta: { ...p.meta, step: k } })); setNavOpen(false); if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" }); };
  const setVal = (s: QStep, v: unknown, other?: string) => setSt((p) => {
    const sc = { ...(p.answers[s.scope] ?? {}), [s.q.id]: v };
    if (other !== undefined) sc[s.q.id + OTHER] = other;
    if (!selectedOther(cfg, s.q, v)) delete sc[s.q.id + OTHER];
    const skipped = { ...(p.meta.skipped ?? {}) }; delete skipped[s.key];
    const complaints = s.q.id === "c_category" ? p.complaints.map((c) => (c.id === s.scope ? { ...c, category: String(v) } : c)) : p.complaints;
    return { ...p, complaints, answers: { ...p.answers, [s.scope]: sc }, meta: { ...p.meta, skipped } };
  });
  const setOther = (s: QStep, text: string) => setSt((p) => ({ ...p, answers: { ...p.answers, [s.scope]: { ...(p.answers[s.scope] ?? {}), [s.q.id + OTHER]: text } } }));
  const ack = (id: string) => setSt((p) => ({ ...p, meta: { ...p.meta, ack: { ...(p.meta.ack ?? {}), [id]: { at: new Date().toISOString(), source: mode } } } }));
  const skip = (s: QStep) => setSt((p) => ({ ...p, meta: { ...p.meta, skipped: { ...(p.meta.skipped ?? {}), [s.key]: true } } }));
  const addComplaint = () => { const c = newComplaint(st.complaints.length); setSt((p) => ({ ...p, complaints: [...p.complaints, c], answers: { ...p.answers, [c.id]: {} } })); setKey(`${c.id}|c_category`); };
  const removeComplaint = (id: string) => {
    if (!confirm(t("confirm_remove"))) return;
    setSt((p) => {
      const rest = p.complaints.filter((c) => c.id !== id).map((c, i) => ({ ...c, position: i }));
      const answers = { ...p.answers }; delete answers[id];
      return { ...p, complaints: rest.length ? rest : [newComplaint(0)], answers };
    });
    setKey("");
  };

  // ---- navigation ----
  const stepError = (s: Step) => (s.kind === "q" ? validateStep(cfg, st, s, lang) : null);
  const next = () => {
    if (cur.kind === "q") { const e = stepError(cur); if (e) { setErr(e); return; } }
    if (pending.length) { setErr(t("alert_must_ack")); return; }
    const n = steps[idx + 1]; if (n) go(n.key);
  };
  const prev = () => { const p = steps[idx - 1]; if (p) go(p.key); };
  const saveDraft = async () => { dirty.current = true; const ok = await flush(); setNotice(ok ? t("saved") : t("save_failed")); };

  const missing = missingRequired(cfg, st, steps);
  const submit = async (emergency = false) => {
    setBusy(true); setErr(null);
    dirty.current = true;
    const ok = await flush();
    if (!ok) { setBusy(false); setErr(t("save_failed")); return; }
    const r = await submitCase(caseId, emergency, doctor ? { doctor, when: when ? new Date(when).toISOString() : undefined, message: note } : undefined);
    if (!r.ok) { setBusy(false); setErr(r.error ?? t("save_failed")); return; }
    await clearLocal(userId, caseId); dirty.current = false;
    router.push(`/cases/${caseId}`);
  };
  const finishDoctor = async () => { setBusy(true); dirty.current = true; await flush(); router.push(`/cases/${caseId}`); };

  // ---- derived UI data ----
  const answeredCount = flowQ.filter((s) => isAnswered(st, s) || isSkipped(st, s)).length;
  const pct = flowQ.length ? Math.round((answeredCount / flowQ.length) * 100) : 0;
  const sections = useMemo(() => {
    const out: { key: string; steps: QStep[]; first: string }[] = [];
    for (const s of steps) {
      if (s.kind === "more") continue;
      if (s.kind === "review") { out.push({ key: "review", steps: [], first: s.key }); continue; }
      const last = out[out.length - 1];
      if (last && last.key === s.section) last.steps.push(s); else out.push({ key: s.section, steps: [s], first: s.key });
    }
    return out;
  }, [steps]);
  const curSection = cur?.section ?? "";

  if (!cur) return <p className="muted text-sm">{t("no_questions")}</p>;
  const isFirst = idx === 0, isReview = cur.kind === "review";
  const complaintId = cur.kind === "q" && cur.scope !== "global" ? cur.scope : cur.kind === "more" ? cur.section.slice(10) : null;

  const StatusPill = (
    <span className={`inline-flex items-center gap-1 text-xs ${status === "error" || status === "offline" ? "text-amber-600" : "muted"}`} role="status" aria-live="polite">
      {status === "saving" && <><Loader2 size={12} className="animate-spin" />{t("saving")}</>}
      {status === "saved" && <><Check size={12} />{t("saved")}</>}
      {status === "offline" && <><CloudOff size={12} />{t("offline")}</>}
      {status === "error" && <><CloudOff size={12} />{t("save_failed")}</>}
    </span>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
      {/* section navigation */}
      <aside className="lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:self-start">
        <button className="btn-outline w-full justify-between lg:hidden" onClick={() => setNavOpen((o) => !o)}>{sectionTitle(cfg, st, curSection, lang)} · {pct}%<ChevronRight size={16} className={navOpen ? "rotate-90" : ""} /></button>
        <nav className={`${navOpen ? "block" : "hidden"} mt-2 card !p-2 text-sm lg:mt-0 lg:block`} aria-label={t("section")}>
          {sections.map((sec) => {
            const done = sec.steps.filter((s) => isAnswered(st, s) || isSkipped(st, s)).length, total = sec.steps.length;
            const active = sec.key === curSection;
            return (
              <button key={sec.key} onClick={() => go(sec.first)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left ${active ? "bg-teal-50 font-semibold text-teal-800 dark:bg-teal-900/30 dark:text-teal-200" : "hover:bg-slate-50 dark:hover:bg-slate-800/50"}`}>
                <span className="truncate">{sectionTitle(cfg, st, sec.key, lang)}</span>
                {total > 0 && <span className={`shrink-0 text-xs ${done === total ? "text-green-600" : "muted"}`}>{done === total ? <Check size={14} /> : `${done}/${total}`}</span>}
              </button>
            );
          })}
        </nav>
      </aside>

      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-[160px] flex-1">
            <div className="mb-1 flex justify-between text-xs"><span className="muted">{t("progress")} {pct}% · {t("step_of")} {Math.min(idx + 1, steps.length)} {t("of")} {steps.length}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-2 rounded-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} /></div>
          </div>
          <div className="flex items-center gap-2">
            {StatusPill}
            {cfg.defaults?.show_language_switch && (
              <div className="flex overflow-hidden rounded-lg border border-slate-300 text-xs dark:border-slate-700" role="group" aria-label={t("language")}>
                {(["bn", "en"] as Lang[]).map((l) => <button key={l} onClick={() => setSt((p) => ({ ...p, lang: l }))} className={`px-2.5 py-1 ${lang === l ? "bg-teal-600 text-white" : ""}`}>{l === "bn" ? "বাংলা" : "EN"}</button>)}
              </div>
            )}
          </div>
        </div>

        {mode === "doctor" && <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">{t("clinician_edit")}: {lang === "bn" ? "আপনার প্রতিটি পরিবর্তন অডিট লগে নথিভুক্ত হবে।" : "every change is recorded in the audit log."}</p>}
        {notice && <p className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900 dark:bg-teal-900/20 dark:text-teal-100" role="status">{notice}</p>}

        {/* safety alerts: always on top, never hidden by navigation */}
        {alerts.map((a) => (
          <div key={a.id} role="alert" className={`rounded-xl border-2 p-4 ${a.severity === "critical" ? "border-red-700 bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-100" : "border-orange-600 bg-orange-50 text-orange-950 dark:bg-orange-950/30 dark:text-orange-100"}`}>
            <p className="flex items-center gap-2 font-bold"><AlertTriangle size={20} />{t("alert_title")}</p>
            <p className="mt-1 text-sm">{tr(a.message, lang)}</p>
            <p className="mt-1 text-sm font-semibold">{tr(a.action, lang)} · {t("emergency_call")}: <a className="underline" href={`tel:${cfg.engine.emergency_number}`}>{cfg.engine.emergency_number}</a></p>
            {a.ack_required && (st.meta.ack?.[a.id]
              ? <p className="mt-2 text-xs"><Check size={12} className="inline" /> {t("acknowledge")} · {new Date(st.meta.ack[a.id].at).toLocaleString()}</p>
              : <label className="mt-2 flex items-center gap-2 text-sm font-medium"><input type="checkbox" onChange={() => ack(a.id)} className="h-5 w-5" />{t("acknowledge")}</label>)}
          </div>
        ))}
        {alerts.length > 0 && mode === "patient" && !blocked && !isReview && (
          <button className="btn-danger w-full" disabled={busy} onClick={() => confirm(t("submit_now") + "?") && submit(true)}>{busy ? <Loader2 size={16} className="animate-spin" /> : null}{t("submit_now")}</button>
        )}

        <div className="card">
          {blocked && cur.kind === "q" && cur.q.if_no === "stop_and_explain_no_submission" && st.answers.global?.[cur.q.id] === "no" && (
            <div className="mb-3 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100"><b>{t("consent_stop_title")}</b><p className="mt-1">{t("consent_stop")}</p></div>
          )}

          {complaintId && (
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-700">
              <b className="text-teal-700 dark:text-teal-300">{sectionTitle(cfg, st, `complaint:${complaintId}`, lang)}</b>
              {st.complaints.length > 1 && <button onClick={() => removeComplaint(complaintId)} className="inline-flex items-center gap-1 text-xs text-red-600"><Trash2 size={14} />{t("remove_complaint")}</button>}
            </div>
          )}

          {cur.kind === "q" && <QuestionView key={cur.key} cfg={cfg} s={cur} st={st} lang={lang} setVal={setVal} setOther={setOther} skip={skip} caseId={caseId} mode={mode} uploading={uploading} setUploading={setUploading} setErr={setErr} />}

          {cur.kind === "more" && (
            <div>
              <h2 className="text-lg font-semibold">{t("more_complaints_q")}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn" onClick={addComplaint}><Plus size={16} />{t("add_complaint")}</button>
                <button className="btn-outline" onClick={next}>{t("no_more_complaints")}</button>
              </div>
            </div>
          )}

          {isReview && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">{t("review")}</h2>
              {missing.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm dark:bg-amber-900/20">
                  <b>{t("missing")} ({missing.length})</b>
                  <ul className="mt-1 space-y-1">{missing.map((m) => <li key={m.key} className="flex items-center justify-between gap-2"><span>{tr(m.q.prompt, lang)} <span className="muted text-xs">· {sectionTitle(cfg, st, m.section, lang)}</span></span><button className="btn-outline btn-sm" onClick={() => go(m.key)}>{t("jump")}</button></li>)}</ul>
                </div>
              )}
              {sections.filter((s) => s.steps.some((x) => isAnswered(st, x) || isSkipped(st, x))).map((sec) => (
                <details key={sec.key} className="rounded-xl border border-slate-200 p-2 dark:border-slate-700">
                  <summary className="cursor-pointer text-sm font-semibold">{sectionTitle(cfg, st, sec.key, lang)}</summary>
                  <dl className="mt-2 space-y-2 text-sm">
                    {sec.steps.filter((x) => isAnswered(st, x) || isSkipped(st, x)).map((x) => (
                      <div key={x.key} className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1 dark:border-slate-800">
                        <div><dt className="muted text-xs">{tr(x.q.prompt, lang)}</dt><dd>{isSkipped(st, x) ? tr(cfg.defaults?.prefer_not_to_answer_option?.label, lang) : fmtAnswer(cfg, x.q, st.answers[x.scope]?.[x.q.id], st.answers[x.scope]?.[x.q.id + OTHER], lang)}</dd></div>
                        <button className="btn-outline btn-sm shrink-0" onClick={() => go(x.key)}>{t("edit")}</button>
                      </div>
                    ))}
                  </dl>
                </details>
              ))}
              {mode === "patient" && (
                <div className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/60 p-3 dark:border-teal-800 dark:bg-teal-900/20">
                  <b className="text-sm">{lang === "bn" ? "কোন ডাক্তারকে কেসটি দেখাতে চান? (ঐচ্ছিক)" : "Which doctor should review this case? (optional)"}</b>
                  <select className="field" value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="doctor">
                    <option value="">{lang === "bn" ? "এখন না, পরে পাঠাব" : "Not now, I will send it later"}</option>
                    {doctors.map((d) => <option key={d.user_id} value={d.user_id}>{d.full_name}{d.qualification ? ` — ${d.qualification}` : ""}</option>)}
                  </select>
                  {doctor && <>
                    <label className="muted block text-xs">{lang === "bn" ? "অ্যাপয়েন্টমেন্ট নিতে চাইলে সময় (ঐচ্ছিক)" : "Request an appointment (optional)"}<input type="datetime-local" className="field mt-1" value={when} onChange={(e) => setWhen(e.target.value)} /></label>
                    <textarea className="field" maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={lang === "bn" ? "ডাক্তারের জন্য বার্তা (ঐচ্ছিক)" : "Message for the doctor (optional)"} />
                  </>}
                  {!doctors.length && <p className="muted text-xs">{lang === "bn" ? "এখনো কোনো যাচাইকৃত ডাক্তার নেই।" : "No verified doctors are available yet."}</p>}
                </div>
              )}
              <p className="muted text-xs">{tr(cfg.engine.ui.disclaimer, lang)}</p>
            </div>
          )}

          {err && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300">{err}</p>}
        </div>

        <div className="sticky bottom-[var(--bottom-nav-h)] z-30 -mx-4 flex sm:bottom-0 flex-wrap items-center gap-2 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
          <button className="btn-outline" onClick={prev} disabled={isFirst}><ChevronLeft size={16} />{t("previous")}</button>
          <button className="btn-outline" onClick={saveDraft}><Save size={16} />{t("save_draft")}</button>
          <span className="flex-1" />
          {!isReview && cur.kind !== "more" && <button className="btn" onClick={next} disabled={blocked && cur.kind === "q" && cur.q.if_no === "stop_and_explain_no_submission"}>{t("next")}<ChevronRight size={16} /></button>}
          {isReview && mode === "patient" && <button className="btn" disabled={busy || blocked || missing.length > 0 || pending.length > 0 || uploading} onClick={() => submit(false)}>{busy && <Loader2 size={16} className="animate-spin" />}{t("submit")}</button>}
          {isReview && mode === "doctor" && <button className="btn" disabled={busy} onClick={finishDoctor}>{t("back_to_case")}</button>}
        </div>
      </section>
    </div>
  );
}

function QuestionView({ cfg, s, st, lang, setVal, setOther, skip, caseId, mode, uploading, setUploading, setErr }: {
  cfg: Config; s: QStep; st: State; lang: Lang; setVal: (s: QStep, v: unknown, other?: string) => void; setOther: (s: QStep, t: string) => void; skip: (s: QStep) => void;
  caseId: string; mode: string; uploading: boolean; setUploading: (b: boolean) => void; setErr: (e: string | null) => void;
}) {
  const q: Q = s.q, v: any = st.answers[s.scope]?.[q.id], other = String(st.answers[s.scope]?.[q.id + OTHER] ?? "");
  const t = (k: string) => ui(cfg, k, lang);
  const opts = effectiveOptions(cfg, q);
  const needOther = selectedOther(cfg, q, v);
  const otherBox = needOther && (
    <label className="mt-3 block text-sm"><span className="font-medium">{tr(cfg.defaults?.other_option?.text_prompt, lang)} *</span>
      <input className="field mt-1" value={other} maxLength={500} onChange={(e) => setOther(s, e.target.value)} aria-required /></label>
  );
  const lo = q.min ?? q.minimum, hi = q.max ?? q.maximum;
  const skipped = isSkipped(st, s);
  const input = (() => {
    switch (q.type) {
      case "yes_no": return <div className="grid grid-cols-2 gap-2">{["yes", "no"].map((x) => <button key={x} className={opt(v === x)} onClick={() => setVal(s, x)} aria-pressed={v === x}><span className="flex-1 text-center text-base">{t(x)}</span></button>)}</div>;
      case "single_choice": return <div className="space-y-2" role="radiogroup">{opts.map((o) => <button key={o.value} role="radio" aria-checked={v === o.value} className={opt(v === o.value)} onClick={() => setVal(s, o.value)}><span className={`h-4 w-4 shrink-0 rounded-full border-2 ${v === o.value ? "border-teal-600 bg-teal-600" : "border-slate-400"}`} />{tr(o.label, lang)}</button>)}{otherBox}</div>;
      case "multiple_choice": case "body_location": {
        const cur: string[] = Array.isArray(v) ? v : [];
        return <div className={q.type === "body_location" ? "grid grid-cols-2 gap-2 sm:grid-cols-3" : "space-y-2"}>{opts.map((o) => { const on = cur.includes(o.value); return <button key={o.value} role="checkbox" aria-checked={on} className={opt(on)} onClick={() => setVal(s, on ? cur.filter((x) => x !== o.value) : [...cur, o.value])}><span className={`grid h-4 w-4 shrink-0 place-items-center rounded border-2 ${on ? "border-teal-600 bg-teal-600 text-white" : "border-slate-400"}`}>{on && <Check size={12} />}</span>{tr(o.label, lang)}</button>; })}{otherBox}</div>;
      }
      case "short_text": return <input className="field" value={v ?? ""} maxLength={500} onChange={(e) => setVal(s, e.target.value)} placeholder={t("type_here")} />;
      case "long_text": return <textarea className="field min-h-[130px]" value={v ?? ""} maxLength={5000} onChange={(e) => setVal(s, e.target.value)} placeholder={t("type_here")} />;
      case "number": return <input className="field" type="number" inputMode="decimal" min={lo} max={hi} value={v ?? ""} onChange={(e) => setVal(s, e.target.value === "" ? "" : Number(e.target.value))} />;
      case "date": return <input className="field" type="date" value={v ?? ""} max="2100-01-01" onChange={(e) => setVal(s, e.target.value)} />;
      case "time": return <input className="field" type="time" value={v ?? ""} onChange={(e) => setVal(s, e.target.value)} />;
      case "date_time": return <input className="field" type="datetime-local" value={v ?? ""} onChange={(e) => setVal(s, e.target.value)} />;
      case "scale": { const top = q.max ?? 10, bot = q.min ?? 0; return <div className="flex flex-wrap gap-1.5">{Array.from({ length: top - bot + 1 }, (_, i) => bot + i).map((n) => <button key={n} aria-pressed={v === n} onClick={() => setVal(s, n)} className={`h-11 w-11 rounded-xl border text-sm font-semibold ${v === n ? "border-teal-600 bg-teal-600 text-white" : "border-slate-300 dark:border-slate-700"}`}>{n}</button>)}</div>; }
      case "duration": { const d = v && typeof v === "object" ? v : { value: "", unit: "days" }; return <div className="flex gap-2"><input className="field" type="number" min={lo ?? 0} value={d.value ?? ""} onChange={(e) => setVal(s, { ...d, value: e.target.value === "" ? "" : Number(e.target.value) })} /><select className="field !w-auto" value={d.unit ?? "days"} onChange={(e) => setVal(s, { ...d, unit: e.target.value })}>{["hours", "days", "weeks", "months", "years"].map((u) => <option key={u} value={u}>{t(u)}</option>)}</select></div>; }
      case "height_weight": { const d = v && typeof v === "object" ? v : {}; return <div className="grid grid-cols-2 gap-2"><label className="text-sm">{t("height_cm")}<input className="field mt-1" type="number" inputMode="decimal" value={d.height_cm ?? ""} onChange={(e) => setVal(s, { ...d, height_cm: e.target.value === "" ? "" : Number(e.target.value) })} /></label><label className="text-sm">{t("weight_kg")}<input className="field mt-1" type="number" inputMode="decimal" value={d.weight_kg ?? ""} onChange={(e) => setVal(s, { ...d, weight_kg: e.target.value === "" ? "" : Number(e.target.value) })} /></label></div>; }
      case "file_upload": {
        const files: any[] = Array.isArray(v) ? v : [];
        const accept = (q.accept ?? ["pdf", "jpg", "jpeg", "png"]).map((x) => "." + x).join(",");
        const up = async (f: File | undefined) => {
          if (!f) return; setUploading(true); setErr(null);
          const fd = new FormData(); fd.set("file", f);
          const r = await fetch(`/api/cases/${caseId}/upload`, { method: "POST", body: fd });
          const j = await r.json().catch(() => ({}));
          setUploading(false);
          if (!r.ok) { setErr(j.error ?? "Upload failed"); return; }
          setVal(s, [...files, j]);
        };
        return <div className="space-y-2"><input type="file" accept={accept} disabled={uploading || mode !== "patient"} onChange={(e) => up(e.target.files?.[0])} className="block w-full text-sm" />
          {uploading && <p className="muted flex items-center gap-1 text-xs"><Loader2 size={12} className="animate-spin" />{t("uploading")}</p>}
          <ul className="space-y-1 text-sm">{files.map((f, i) => <li key={f.path} className="flex items-center justify-between rounded-lg border border-slate-200 px-2 py-1 dark:border-slate-700"><span className="truncate">{f.name}</span><button className="text-red-600" onClick={() => setVal(s, files.filter((_, j) => j !== i))} aria-label="remove"><Trash2 size={14} /></button></li>)}</ul></div>;
      }
      default: return <textarea className="field" value={v ?? ""} onChange={(e) => setVal(s, e.target.value)} />;
    }
  })();
  return (
    <div>
      <h2 className="text-lg font-semibold leading-snug">{tr(q.prompt, lang)}{q.required && <span className="text-red-600" aria-label="required"> *</span>}</h2>
      {s.sensitive && <p className="muted mt-1 text-xs">{t("sensitive_note")}</p>}
      <div className={`mt-3 ${skipped ? "pointer-events-none opacity-40" : ""}`}>{input}</div>
      {(s.sensitive && !q.required) && <button className={`mt-3 text-sm underline ${skipped ? "font-semibold" : ""}`} onClick={() => skip(s)}>{skipped ? "✓ " : ""}{t("skip")} — {tr(cfg.defaults?.prefer_not_to_answer_option?.label, lang)}</button>}
    </div>
  );
}
