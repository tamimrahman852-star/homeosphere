import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Shell, inp } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { getConfig } from "@/lib/caseServer";
import { findGroup, type Q } from "@/lib/caseEngine";
import { addQuestion, deleteGroup, deleteQuestion, moveQuestion, saveGroup, saveQuestion, toggleQuestion } from "../actions";
export const dynamic = "force-dynamic";
const TYPES = ["single_choice", "multiple_choice", "yes_no", "short_text", "long_text", "number", "date", "time", "date_time", "scale", "duration", "height_weight", "body_location", "file_upload"];

function QFields({ q, g }: { q?: Q; g: string }) {
  const opts = (q?.options ?? []).map((o) => [o.value, o.label.bn, o.label.en, o.requires_text ? "text" : ""].join("|").replace(/\|$/, "")).join("\n");
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <input type="hidden" name="group" value={g} />{q && <input type="hidden" name="orig" value={q.id} />}
      <label className="text-xs muted">Question id<input name="id" required defaultValue={q?.id} pattern="[A-Za-z0-9_\-]+" className={inp} /></label>
      <label className="text-xs muted">Answer type<select name="type" defaultValue={q?.type ?? "short_text"} className={inp}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
      <label className="text-xs muted">Prompt (বাংলা)<textarea name="prompt_bn" required defaultValue={q?.prompt.bn} className={inp} /></label>
      <label className="text-xs muted">Prompt (English)<textarea name="prompt_en" required defaultValue={q?.prompt.en} className={inp} /></label>
      <label className="text-xs muted sm:col-span-2">Options (choice types): one per line <code>value|বাংলা|English|text</code> — add <code>|text</code> if the option needs a written detail. An “Other” option is added automatically.<textarea name="options" defaultValue={opts} className={`${inp} min-h-[90px] font-mono text-xs`} /></label>
      <label className="text-xs muted">Min<input name="min" type="number" step="any" defaultValue={q?.min ?? q?.minimum} className={inp} /></label>
      <label className="text-xs muted">Max<input name="max" type="number" step="any" defaultValue={q?.max ?? q?.maximum} className={inp} /></label>
      <label className="text-xs muted sm:col-span-2">Show only when (condition JSON, e.g. <code>{`{"all":[{"field":"p_age","operator":"lt","value":18}]}`}</code>)<textarea name="display_when" defaultValue={q?.display_when ? JSON.stringify(q.display_when) : ""} className={`${inp} font-mono text-xs`} /></label>
      <label className="text-xs muted">Follow-up question ids shown only if answer is “yes” (comma separated)<input name="follow_up" defaultValue={q?.follow_up_if_yes?.join(", ")} className={inp} /></label>
      <label className="text-xs muted">If “no”<select name="if_no" defaultValue={q?.if_no ?? ""} className={inp}><option value="">—</option><option value="stop_and_explain_no_submission">stop (cannot submit)</option><option value="skip_section">skip rest of section</option></select></label>
      <div className="flex flex-wrap gap-4 text-sm sm:col-span-2"><label><input type="checkbox" name="required" defaultChecked={q?.required} /> Required</label><label><input type="checkbox" name="enabled" defaultChecked={q ? q.enabled !== false : true} /> Enabled</label><label><input type="checkbox" name="sensitive" defaultChecked={q?.sensitive} /> Sensitive (patient may skip)</label></div>
    </div>
  );
}

export default async function Page({ params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const g = decodeURIComponent(group);
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/dashboard");
  const { config: cfg } = await getConfig(supabase);
  const grp = findGroup(cfg, g);
  if (!grp) notFound();
  const isMod = g.startsWith("mod.");
  return (
    <Shell title={`${grp.title?.en ?? grp.id}`} wide>
      <p className="mb-3 text-sm"><Link className="underline" href="/admin/questions/bank">← Question bank</Link> <span className="muted">· {g} · {grp.questions.length} questions</span></p>
      <form action={saveGroup} className="card mb-4 grid gap-2 sm:grid-cols-2"><input type="hidden" name="group" value={g} />
        {!isMod && <><input name="title_bn" defaultValue={grp.title?.bn} placeholder="শিরোনাম" className={inp} /><input name="title_en" defaultValue={grp.title?.en} placeholder="Title" className={inp} /></>}
        {isMod && <><label className="text-xs muted sm:col-span-2">Module shown only when (condition JSON)<textarea name="display_when" defaultValue={grp.display_when ? JSON.stringify(grp.display_when) : ""} className={`${inp} font-mono text-xs`} /></label><label className="text-sm"><input type="checkbox" name="sensitive" defaultChecked={grp.sensitive} /> Sensitive module</label></>}
        <label className="text-sm"><input type="checkbox" name="enabled" defaultChecked={grp.enabled !== false} /> Enabled</label><SubmitButton className="btn">Save group</SubmitButton></form>

      <ol className="space-y-2">{grp.questions.map((q, i) => (
        <li key={q.id} className={`card !p-3 ${q.enabled === false ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span><b>{i + 1}.</b> {q.prompt.en} <code className="muted text-xs">({q.id} · {q.type}{q.required ? " · required" : ""}{q.display_when ? " · conditional" : ""}{q.follow_up_if_yes ? " · has follow-up" : ""})</code>{q.enabled === false && <span className="badge ml-1">disabled</span>}</span>
            <span className="flex gap-1">{(["up", "down"] as const).map((d) => <form key={d} action={moveQuestion}><input type="hidden" name="group" value={g} /><input type="hidden" name="id" value={q.id} /><input type="hidden" name="dir" value={d} /><SubmitButton className="btn-outline btn-sm">{d === "up" ? "↑" : "↓"}</SubmitButton></form>)}
              <form action={toggleQuestion}><input type="hidden" name="group" value={g} /><input type="hidden" name="id" value={q.id} /><SubmitButton className="btn-outline btn-sm">{q.enabled === false ? "Enable" : "Disable"}</SubmitButton></form>
              <form action={deleteQuestion}><input type="hidden" name="group" value={g} /><input type="hidden" name="id" value={q.id} /><SubmitButton className="btn btn-danger btn-sm">Delete</SubmitButton></form></span></div>
          <details className="mt-2"><summary className="cursor-pointer text-sm text-teal-700">Edit</summary><form action={saveQuestion} className="mt-2 grid gap-2"><QFields q={q} g={g} /><SubmitButton className="btn">Save question</SubmitButton></form></details>
        </li>))}
        {!grp.questions.length && <li className="muted text-sm">No questions yet.</li>}</ol>

      <form action={addQuestion} className="card mt-5 grid gap-2"><b>Add a question to this group</b><QFields g={g} /><SubmitButton className="btn">Add question</SubmitButton></form>
      {!(g === `sec.${cfg.engine.complaint_section}`) && <form action={deleteGroup} className="mt-4"><input type="hidden" name="group" value={g} /><SubmitButton className="btn btn-danger btn-sm">Delete this group</SubmitButton></form>}
    </Shell>
  );
}
