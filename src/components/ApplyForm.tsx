"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import SubmitButton from "@/components/SubmitButton";

type Edu = { level: string; institute: string; board: string; group: string; year: string; gpa: string };
type Field = { field_key: string; label_bn: string; label_en: string | null; type: string; required: boolean; options: string[] };
type Def = Partial<Record<"name_en" | "name_bn" | "father_name" | "mother_name" | "dob" | "gender" | "whatsapp" | "guardian_phone" | "address" | "current_institute", string>> & { education?: Edu[] };
const LEVELS = ["SSC / Dakhil", "HSC / Alim", "Diploma", "Honours / Bachelor", "Masters", "DHMS", "BHMS", "Other"];
const blank = (): Edu => ({ level: "", institute: "", board: "", group: "", year: "", gpa: "" });

export default function ApplyForm({ action, courseId, def, fields, bn }: { action: (fd: FormData) => void | Promise<void>; courseId: string; def: Def; fields: Field[]; bn: boolean }) {
  const T = (b: string, e: string) => (bn ? b : e);
  const [edu, setEdu] = useState<Edu[]>(def.education?.length ? def.education : [blank()]);
  const set = (i: number, k: keyof Edu, v: string) => setEdu((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const L = ({ t, children, wide }: { t: string; children: React.ReactNode; wide?: boolean }) => <label className={`grid gap-1 text-sm font-medium ${wide ? "sm:col-span-2" : ""}`}>{t}{children}</label>;
  return (
    <form action={action} className="grid gap-6">
      <input type="hidden" name="course" value={courseId} />
      <input type="hidden" name="education" value={JSON.stringify(edu)} />
      <fieldset className="card grid gap-3 sm:grid-cols-2"><legend className="section-title !mb-0 px-1">1. {T("ব্যক্তিগত তথ্য", "Personal information")}</legend>
        <L t={T("নাম (ইংরেজিতে) *", "Full name (English) *")}><input name="name_en" required minLength={2} defaultValue={def.name_en} className="field" /></L>
        <L t={T("নাম (বাংলায়)", "Full name (Bangla)")}><input name="name_bn" defaultValue={def.name_bn} className="field" /></L>
        <L t={T("পিতার নাম", "Father's name")}><input name="father_name" defaultValue={def.father_name} className="field" /></L>
        <L t={T("মাতার নাম", "Mother's name")}><input name="mother_name" defaultValue={def.mother_name} className="field" /></L>
        <L t={T("জন্ম তারিখ *", "Date of birth *")}><input type="date" name="dob" required defaultValue={def.dob} max={new Date().toISOString().slice(0, 10)} className="field" /></L>
        <L t={T("লিঙ্গ *", "Gender *")}><select name="gender" required defaultValue={def.gender ?? ""} className="field"><option value="" disabled>{T("নির্বাচন করুন", "Select")}</option><option value="male">{T("পুরুষ", "Male")}</option><option value="female">{T("নারী", "Female")}</option><option value="other">{T("অন্যান্য", "Other")}</option></select></L>
        <L t={T("হোয়াটসঅ্যাপ নম্বর *", "WhatsApp number *")}><input name="whatsapp" type="tel" inputMode="tel" required defaultValue={def.whatsapp} placeholder="01XXXXXXXXX" className="field" /></L>
        <L t={T("অভিভাবকের ফোন", "Guardian phone")}><input name="guardian_phone" type="tel" defaultValue={def.guardian_phone} className="field" /></L>
        <L t={T("ঠিকানা *", "Address *")} wide><textarea name="address" required minLength={4} rows={2} defaultValue={def.address} className="field" /></L>
        <L t={T("বর্তমান প্রতিষ্ঠান / কলেজ", "Current institute / college")} wide><input name="current_institute" defaultValue={def.current_institute} className="field" /></L>
      </fieldset>

      <fieldset className="card grid gap-3"><legend className="section-title !mb-0 px-1">2. {T("শিক্ষাগত তথ্য", "Education information")}</legend>
        {edu.map((r, i) => (
          <div key={i} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-3 dark:border-slate-700">
            <L t={T("পরীক্ষা / ডিগ্রি *", "Exam / degree *")}><select required value={r.level} onChange={(e) => set(i, "level", e.target.value)} className="field"><option value="" disabled>{T("নির্বাচন", "Select")}</option>{LEVELS.map((x) => <option key={x}>{x}</option>)}</select></L>
            <L t={T("প্রতিষ্ঠান *", "Institute *")}><input required minLength={2} value={r.institute} onChange={(e) => set(i, "institute", e.target.value)} className="field" /></L>
            <L t={T("বোর্ড / বিশ্ববিদ্যালয়", "Board / university")}><input value={r.board} onChange={(e) => set(i, "board", e.target.value)} className="field" /></L>
            <L t={T("বিভাগ / বিষয়", "Group / subject")}><input value={r.group} onChange={(e) => set(i, "group", e.target.value)} className="field" /></L>
            <L t={T("পাসের সাল *", "Passing year *")}><input required inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="2020" value={r.year} onChange={(e) => set(i, "year", e.target.value.replace(/\D/g, ""))} className="field" /></L>
            <L t={T("ফলাফল (GPA / বিভাগ)", "Result (GPA / division)")}><input value={r.gpa} onChange={(e) => set(i, "gpa", e.target.value)} className="field" /></L>
            {edu.length > 1 && <button type="button" onClick={() => setEdu((p) => p.filter((_, j) => j !== i))} className="inline-flex items-center gap-1 text-xs text-red-600 sm:col-span-3"><Trash2 size={14} />{T("মুছুন", "Remove")}</button>}
          </div>))}
        {edu.length < 8 && <button type="button" onClick={() => setEdu((p) => [...p, blank()])} className="btn-outline btn-sm w-fit"><Plus size={15} />{T("আরও যোগ করুন", "Add another")}</button>}
      </fieldset>

      {fields.length > 0 && (
        <fieldset className="card grid gap-3 sm:grid-cols-2"><legend className="section-title !mb-0 px-1">3. {T("কোর্স সংক্রান্ত তথ্য", "Course-specific questions")}</legend>
          {fields.map((f) => { const label = `${(bn ? f.label_bn : f.label_en) || f.label_bn}${f.required ? " *" : ""}`, n = `f_${f.field_key}`; return (
            <L key={f.field_key} t={label} wide={f.type === "textarea"}>
              {f.type === "textarea" ? <textarea name={n} required={f.required} rows={3} className="field" />
                : f.type === "select" ? <select name={n} required={f.required} defaultValue="" className="field"><option value="" disabled>{T("নির্বাচন করুন", "Select")}</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
                : <input name={n} required={f.required} type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "phone" ? "tel" : "text"} className="field" />}
            </L>); })}
        </fieldset>)}

      <label className="grid gap-1 text-sm font-medium">{T("আরও কিছু জানাতে চাইলে (ঐচ্ছিক)", "Anything else you want to tell us (optional)")}<textarea name="note" rows={3} maxLength={1000} className="field" /></label>
      <SubmitButton className="btn w-full">{T("আবেদন জমা দিন", "Submit application")}</SubmitButton>
    </form>
  );
}
