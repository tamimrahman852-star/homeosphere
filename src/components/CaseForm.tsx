"use client";
import SubmitButton from "@/components/SubmitButton";
import { useState } from "react";
import { isVisible, isEmpty, type Rule } from "@/lib/visibility";
type Q = { id: string; type: string; label_bn: string; label_en: string | null; is_required: boolean; category: string };
type Opt = { question_id: string; value: string; label_bn: string; is_emergency: boolean };
export default function CaseForm({ questions, options, rules, initial, action }: {
  questions: Q[]; options: Opt[]; rules: Rule[]; initial: Record<string, unknown>;
  action: (fd: FormData) => Promise<void>;
}) {
  const [a, setA] = useState<Record<string, unknown>>(initial);
    const set = (id: string, v: unknown) => setA((p) => ({ ...p, [id]: v }));
  const visible = questions.filter((q) => isVisible(q.id, rules, a));
  const done = visible.filter((q) => !isEmpty(a[q.id])).length;
  const emergency = options.some((o) => o.is_emergency && (a[o.question_id] === o.value || (Array.isArray(a[o.question_id]) && (a[o.question_id] as string[]).includes(o.value))));
  let last = "";
  return (
    <form action={action} onSubmit={(e) => {
      const sub = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
      if (sub?.value === "submit" && visible.some((q) => q.is_required && isEmpty(a[q.id]))) { e.preventDefault(); alert("Please answer all required questions."); }
    }} className="space-y-4">
      <input type="hidden" name="answers" value={JSON.stringify(a)} />
      <div className="sticky top-[var(--header-h)] z-10 -mx-4 bg-[rgb(var(--bg)/0.85)] px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:px-0"><div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-blue-600 transition-all" style={{ width: `${visible.length ? (done / visible.length) * 100 : 0}%` }} /></div><p className="mt-1.5 text-right text-xs font-medium text-slate-500">{done} / {visible.length}</p></div>
      {emergency && <p className="rounded-xl border border-red-300 bg-red-50 p-4 font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">⚠️ Emergency warning: please contact emergency medical services or the nearest hospital immediately.</p>}
      {visible.map((q) => {
        const opts = options.filter((o) => o.question_id === q.id);
        const head = q.category !== last ? (last = q.category) : null;
        return (
          <div key={q.id}>
            {head && <h3 className="mt-8 border-b border-slate-200 pb-2 text-lg font-bold text-teal-800 dark:border-slate-800 dark:text-teal-300">{head}</h3>}
            <label className="mb-1.5 mt-3 block text-sm font-semibold leading-snug">{q.label_bn}{q.label_en ? ` / ${q.label_en}` : ""}{q.is_required && " *"}</label>
            {q.type === "single_choice" && <select className="field" value={(a[q.id] as string) ?? ""} onChange={(e) => set(q.id, e.target.value)}><option value="">—</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label_bn}</option>)}</select>}
            {q.type === "yes_no" && <select className="field" value={(a[q.id] as string) ?? ""} onChange={(e) => set(q.id, e.target.value)}><option value="">—</option><option value="yes">হ্যাঁ / Yes</option><option value="no">না / No</option></select>}
            {q.type === "multiple_choice" && opts.map((o) => { const cur = (a[q.id] as string[]) ?? []; return <label key={o.value} className="mb-2 mr-2 inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm transition has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 dark:border-slate-700 dark:has-[:checked]:bg-teal-950/40"><input type="checkbox" checked={cur.includes(o.value)} onChange={(e) => set(q.id, e.target.checked ? [...cur, o.value] : cur.filter((x) => x !== o.value))} />{o.label_bn}</label>; })}
            {["text", "number", "date"].includes(q.type) && <input type={q.type} className="field" value={(a[q.id] as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} />}
            {q.type === "rating" && <input type="range" min={1} max={10} value={Number(a[q.id] ?? 5)} onChange={(e) => set(q.id, Number(e.target.value))} />}
          </div>
        );
      })}
      {!questions.length && <p className="empty">No active questions yet.</p>}
      <div className="sticky bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+0.5rem)] z-10 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-lift backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:static sm:flex sm:border-0 sm:bg-transparent sm:p-0 sm:pt-4 sm:shadow-none">
        <SubmitButton name="mode" value="draft" className="btn-outline">Save draft</SubmitButton>
        <SubmitButton name="mode" value="submit" className="btn">Submit for review</SubmitButton>
      </div>
    </form>
  );
}
