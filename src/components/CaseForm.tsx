"use client";
import { useState } from "react";
import { isVisible, isEmpty, type Rule } from "@/lib/visibility";
type Q = { id: string; type: string; label_bn: string; label_en: string | null; is_required: boolean; category: string };
type Opt = { question_id: string; value: string; label_bn: string; is_emergency: boolean };
export default function CaseForm({ questions, options, rules, initial, action }: {
  questions: Q[]; options: Opt[]; rules: Rule[]; initial: Record<string, unknown>;
  action: (fd: FormData) => Promise<void>;
}) {
  const [a, setA] = useState<Record<string, unknown>>(initial);
  const [mode, setMode] = useState("draft");
  const set = (id: string, v: unknown) => setA((p) => ({ ...p, [id]: v }));
  const visible = questions.filter((q) => isVisible(q.id, rules, a));
  const done = visible.filter((q) => !isEmpty(a[q.id])).length;
  const emergency = options.some((o) => o.is_emergency && (a[o.question_id] === o.value || (Array.isArray(a[o.question_id]) && (a[o.question_id] as string[]).includes(o.value))));
  let last = "";
  return (
    <form action={action} onSubmit={(e) => {
      if (mode === "submit" && visible.some((q) => q.is_required && isEmpty(a[q.id]))) { e.preventDefault(); alert("Please answer all required questions."); }
    }} className="space-y-4">
      <input type="hidden" name="answers" value={JSON.stringify(a)} />
      <input type="hidden" name="mode" value={mode} />
      <div className="h-2 rounded bg-slate-200"><div className="h-2 rounded bg-brand" style={{ width: `${visible.length ? (done / visible.length) * 100 : 0}%` }} /></div>
      {emergency && <p className="rounded bg-red-50 p-3 text-red-700">Emergency warning: please contact emergency medical services or the nearest hospital immediately.</p>}
      {visible.map((q) => {
        const opts = options.filter((o) => o.question_id === q.id);
        const head = q.category !== last ? (last = q.category) : null;
        return (
          <div key={q.id}>
            {head && <h3 className="mt-4 border-b pb-1 font-semibold text-brand">{head}</h3>}
            <label className="mt-2 block text-sm font-medium">{q.label_bn}{q.label_en ? ` / ${q.label_en}` : ""}{q.is_required && " *"}</label>
            {q.type === "single_choice" && <select className="w-full rounded border p-2 text-slate-900" value={(a[q.id] as string) ?? ""} onChange={(e) => set(q.id, e.target.value)}><option value="">—</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label_bn}</option>)}</select>}
            {q.type === "yes_no" && <select className="w-full rounded border p-2 text-slate-900" value={(a[q.id] as string) ?? ""} onChange={(e) => set(q.id, e.target.value)}><option value="">—</option><option value="yes">হ্যাঁ / Yes</option><option value="no">না / No</option></select>}
            {q.type === "multiple_choice" && opts.map((o) => { const cur = (a[q.id] as string[]) ?? []; return <label key={o.value} className="mr-3 inline-flex items-center gap-1 text-sm"><input type="checkbox" checked={cur.includes(o.value)} onChange={(e) => set(q.id, e.target.checked ? [...cur, o.value] : cur.filter((x) => x !== o.value))} />{o.label_bn}</label>; })}
            {["text", "number", "date"].includes(q.type) && <input type={q.type} className="w-full rounded border p-2 text-slate-900" value={(a[q.id] as string) ?? ""} onChange={(e) => set(q.id, e.target.value)} />}
            {q.type === "rating" && <input type="range" min={1} max={10} value={Number(a[q.id] ?? 5)} onChange={(e) => set(q.id, Number(e.target.value))} />}
          </div>
        );
      })}
      {!questions.length && <p className="text-sm text-slate-500">No active questions yet.</p>}
      <div className="flex gap-3 pt-4">
        <button onClick={() => setMode("draft")} className="rounded border px-4 py-2">Save draft</button>
        <button onClick={() => setMode("submit")} className="rounded bg-brand px-4 py-2 text-white">Submit for review</button>
      </div>
    </form>
  );
}
