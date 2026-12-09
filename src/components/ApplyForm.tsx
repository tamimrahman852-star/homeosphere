"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, CheckCircle2, ArrowRight } from "lucide-react";

export type Edu = { level: string; institute: string; board: string; group: string; year: string; gpa: string };
type Field = { field_key: string; label_bn: string; label_en: string | null; type: string; required: boolean; options: string[] };
export type Def = Partial<Record<"name_en" | "name_bn" | "father_name" | "mother_name" | "dob" | "gender" | "whatsapp" | "guardian_phone" | "address" | "current_institute", string>> & { education?: Edu[] };
type Result = { error?: string; redirect?: string };
const LEVELS = ["SSC / Dakhil", "HSC / Alim", "Diploma", "Honours / Bachelor", "Masters", "DHMS", "BHMS", "Other"];
const blank = (): Edu => ({ level: "", institute: "", board: "", group: "", year: "", gpa: "" });
const PERSONAL = ["name_en", "name_bn", "father_name", "mother_name", "dob", "gender", "whatsapp", "guardian_phone", "address", "current_institute"] as const;

/** Defined at module level on purpose: a component declared inside another component is re-created on every render, which remounts the inputs and closes the mobile keyboard after each letter. */
const L = ({ t, children, wide }: { t: string; children: React.ReactNode; wide?: boolean }) => <label className={`grid gap-1 text-sm font-medium ${wide ? "sm:col-span-2" : ""}`}>{t}{children}</label>;

export default function ApplyForm({ action, courseId, admissionId, def, answers = {}, fields, bn, submitLabel, draftKey }: {
  action: (fd: FormData) => Promise<Result>; courseId: string; admissionId?: string; def: Def; answers?: Record<string, string>; fields: Field[]; bn: boolean; submitLabel?: string; draftKey?: string;
}) {
  const T = (b: string, e: string) => (bn ? b : e);
  const router = useRouter();
  const init = () => { const v: Record<string, string> = {}; for (const k of PERSONAL) v[k] = (def as any)[k] ?? ""; for (const f of fields) v["f_" + f.field_key] = answers[f.field_key] ?? ""; v.note = answers._note ?? ""; return v; };
  const [v, setV] = useState<Record<string, string>>(init);
  const [edu, setEdu] = useState<Edu[]>(def.education?.length ? def.education : [blank()]);
  const [err, setErr] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const top = useRef<HTMLDivElement>(null), ready = useRef(false);
  const set = (k: string, val: string) => setV((p) => ({ ...p, [k]: val }));
  const setE = (i: number, k: keyof Edu, val: string) => setEdu((p) => p.map((r, j) => (j === i ? { ...r, [k]: val } : r)));

  // draft: restore on first load, then keep saving on this device
  useEffect(() => {
    if (draftKey) {
      try {
        const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
        if (d?.v) { setV((p) => ({ ...p, ...d.v })); if (Array.isArray(d.edu) && d.edu.length) setEdu(d.edu); setRestored(true); }
      } catch {}
    }
    ready.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!draftKey || !ready.current) return;
    const t = setTimeout(() => { try { localStorage.setItem(draftKey, JSON.stringify({ v, edu, at: Date.now() })); setSaved(Date.now()); } catch {} }, 500);
    return () => clearTimeout(t);
  }, [v, edu, draftKey]);

  const check = (): string | null => {
    if (!/^(\+?88)?01[3-9]\d{8}$/.test(v.whatsapp.replace(/[\s-]/g, "")) && !/^\+?\d{10,15}$/.test(v.whatsapp.replace(/[\s-]/g, ""))) return T("সঠিক হোয়াটসঅ্যাপ নম্বর দিন (01XXXXXXXXX)", "Enter a valid WhatsApp number (01XXXXXXXXX)");
    for (const [i, r] of edu.entries()) if (!r.level || r.institute.trim().length < 2 || !/^\d{4}$/.test(r.year)) return T(`শিক্ষাগত তথ্য #${i + 1}: পরীক্ষা, প্রতিষ্ঠান ও পাসের সাল (৪ অঙ্ক) দিন`, `Education #${i + 1}: exam, institute and a 4-digit passing year are required`);
    const y = new Date().getFullYear(); if (edu.some((r) => +r.year > y + 1 || +r.year < 1950)) return T("পাসের সাল সঠিক নয়", "Passing year looks wrong");
    return null;
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const m = check(); if (m) { setErr(m); top.current?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    setErr(null);
    const fd = new FormData();
    fd.set("course", courseId); if (admissionId) fd.set("admission", admissionId);
    for (const [k, val] of Object.entries(v)) fd.set(k, val.trim());
    fd.set("education", JSON.stringify(edu));
    start(async () => {
      let r: Result;
      try { r = await action(fd); } catch { r = { error: T("নেটওয়ার্ক সমস্যা। আপনার তথ্য ফর্মে আছে, আবার চেষ্টা করুন।", "Network problem. Your answers are still here, please try again.") }; }
      if (r?.error) { setErr(r.error); top.current?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      if (draftKey) try { localStorage.removeItem(draftKey); } catch {}
      router.push(r?.redirect ?? "/my/admissions");
    });
  };
  const bind = (k: string) => ({ value: v[k] ?? "", onChange: (e: React.ChangeEvent<any>) => set(k, e.target.value) });

  return (
    <form onSubmit={submit} className="grid gap-6" noValidate={false}>
      <div ref={top} className="scroll-mt-24" />
      {restored && <p className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900 dark:bg-teal-900/20 dark:text-teal-100">{T("আপনার আগের অসম্পূর্ণ ফর্মের তথ্য ফিরিয়ে আনা হয়েছে।", "Your previously typed answers were restored.")}</p>}
      {err && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-800 dark:bg-red-950/30 dark:text-red-200">{err}</p>}
      <fieldset className="card grid gap-3 sm:grid-cols-2"><legend className="section-title !mb-0 px-1">1. {T("ব্যক্তিগত তথ্য", "Personal information")}</legend>
        <L t={T("নাম (ইংরেজিতে) *", "Full name (English) *")}><input required minLength={2} autoComplete="name" className="field" {...bind("name_en")} /></L>
        <L t={T("নাম (বাংলায়)", "Full name (Bangla)")}><input className="field" {...bind("name_bn")} /></L>
        <L t={T("পিতার নাম", "Father's name")}><input className="field" {...bind("father_name")} /></L>
        <L t={T("মাতার নাম", "Mother's name")}><input className="field" {...bind("mother_name")} /></L>
        <L t={T("জন্ম তারিখ *", "Date of birth *")}><input type="date" required max={new Date().toISOString().slice(0, 10)} className="field" {...bind("dob")} /></L>
        <L t={T("লিঙ্গ *", "Gender *")}><select required className="field" {...bind("gender")}><option value="" disabled>{T("নির্বাচন করুন", "Select")}</option><option value="male">{T("পুরুষ", "Male")}</option><option value="female">{T("নারী", "Female")}</option><option value="other">{T("অন্যান্য", "Other")}</option></select></L>
        <L t={T("হোয়াটসঅ্যাপ নম্বর *", "WhatsApp number *")}><input type="tel" inputMode="tel" required placeholder="01XXXXXXXXX" autoComplete="tel" className="field" {...bind("whatsapp")} /></L>
        <L t={T("অভিভাবকের ফোন", "Guardian phone")}><input type="tel" inputMode="tel" className="field" {...bind("guardian_phone")} /></L>
        <L t={T("ঠিকানা *", "Address *")} wide><textarea required minLength={4} rows={2} autoComplete="street-address" className="field" {...bind("address")} /></L>
      </fieldset>

      <fieldset className="card grid gap-3"><legend className="section-title !mb-0 px-1">2. {T("একাডেমিক / শিক্ষাগত তথ্য", "Academic / education information")}</legend>
        <L t={T("বর্তমান প্রতিষ্ঠান / কলেজ", "Current institute / college")}><input className="field" {...bind("current_institute")} /></L>
        {edu.map((r, i) => (
          <div key={i} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-3 dark:border-slate-700">
            <p className="text-xs font-bold text-teal-700 sm:col-span-3 dark:text-teal-300">{T("শিক্ষাগত যোগ্যতা", "Qualification")} #{i + 1}</p>
            <L t={T("পরীক্ষা / ডিগ্রি *", "Exam / degree *")}><select required value={r.level} onChange={(e) => setE(i, "level", e.target.value)} className="field"><option value="" disabled>{T("নির্বাচন", "Select")}</option>{LEVELS.map((x) => <option key={x}>{x}</option>)}</select></L>
            <L t={T("প্রতিষ্ঠান *", "Institute *")}><input required minLength={2} value={r.institute} onChange={(e) => setE(i, "institute", e.target.value)} className="field" /></L>
            <L t={T("বোর্ড / বিশ্ববিদ্যালয়", "Board / university")}><input value={r.board} onChange={(e) => setE(i, "board", e.target.value)} className="field" /></L>
            <L t={T("বিভাগ / বিষয়", "Group / subject")}><input value={r.group} onChange={(e) => setE(i, "group", e.target.value)} className="field" /></L>
            <L t={T("পাসের সাল *", "Passing year *")}><input required inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="2020" value={r.year} onChange={(e) => setE(i, "year", e.target.value.replace(/\D/g, ""))} className="field" /></L>
            <L t={T("ফলাফল (GPA / বিভাগ)", "Result (GPA / division)")}><input value={r.gpa} onChange={(e) => setE(i, "gpa", e.target.value)} className="field" /></L>
            {edu.length > 1 && <button type="button" onClick={() => setEdu((p) => p.filter((_, j) => j !== i))} className="inline-flex w-fit items-center gap-1 text-xs text-red-600 sm:col-span-3"><Trash2 size={14} />{T("এই তথ্য মুছুন", "Remove this")}</button>}
          </div>))}
        {edu.length < 8 && <button type="button" onClick={() => setEdu((p) => [...p, blank()])} className="btn-outline btn-sm w-fit"><Plus size={15} />{T("আরেকটি যোগ্যতা যোগ করুন", "Add another qualification")}</button>}
      </fieldset>

      {fields.length > 0 && (
        <fieldset className="card grid gap-3 sm:grid-cols-2"><legend className="section-title !mb-0 px-1">3. {T("কোর্স সংক্রান্ত তথ্য", "Course-specific questions")}</legend>
          {fields.map((f) => { const label = `${(bn ? f.label_bn : f.label_en) || f.label_bn}${f.required ? " *" : ""}`, k = `f_${f.field_key}`; return (
            <L key={f.field_key} t={label} wide={f.type === "textarea"}>
              {f.type === "textarea" ? <textarea required={f.required} rows={3} className="field" {...bind(k)} />
                : f.type === "select" ? <select required={f.required} className="field" {...bind(k)}><option value="" disabled>{T("নির্বাচন করুন", "Select")}</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
                : <input required={f.required} type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "phone" ? "tel" : "text"} className="field" {...bind(k)} />}
            </L>); })}
        </fieldset>)}

      <label className="grid gap-1 text-sm font-medium">{T("আরও কিছু জানাতে চাইলে (ঐচ্ছিক)", "Anything else you want to tell us (optional)")}<textarea rows={3} maxLength={1000} className="field" {...bind("note")} /></label>

      <div className="sticky bottom-[var(--bottom-nav-h)] z-30 -mx-4 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 dark:border-slate-800 dark:bg-slate-950/90">
        <button className="btn w-full" disabled={pending}>{pending ? <Loader2 size={18} className="animate-spin" /> : null}{submitLabel ?? T("পরবর্তী: পেমেন্ট", "Next: Payment")}{!pending && <ArrowRight size={18} />}</button>
        {draftKey && saved && <p className="muted mt-1 flex items-center justify-center gap-1 text-[11px]"><CheckCircle2 size={12} />{T("এই ডিভাইসে ড্রাফট সংরক্ষিত", "Draft saved on this device")}</p>}
      </div>
    </form>
  );
}
