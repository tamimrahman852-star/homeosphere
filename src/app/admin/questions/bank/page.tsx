import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell, inp } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { getConfig } from "@/lib/caseServer";
import { validateConfig } from "@/lib/caseEngine";
import { addGroup, importConfigFile, moveSection, restoreDefault, restoreVersion, saveAdvanced } from "./actions";
export const dynamic = "force-dynamic";
const ADV = ["engine", "safety_alerts", "red_flag_rules", "defaults", "global_rules", "ui_metadata"];

export default async function Page({ searchParams }: { searchParams: Promise<{ adv?: string }> }) {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/dashboard");
  const { adv = "engine" } = await searchParams;
  const { config: cfg, version, fromDb } = await getConfig(supabase);
  const issues = validateConfig(cfg);
  const { data: versions } = await supabase.from("case_configs").select("version,note,created_at,is_active").order("version", { ascending: false }).limit(15);
  const all = [...cfg.sections.map((s) => s.questions.length), ...Object.values(cfg.complaint_question_modules).map((m) => m.questions.length), ...cfg.clinician_only.sections.map((s) => s.questions.length)].reduce((a, b) => a + b, 0);
  const order = [...cfg.engine.section_order, ...cfg.sections.map((s) => s.id).filter((i) => !cfg.engine.section_order.includes(i))];
  const row = (href: string, title: string, n: number, off?: boolean, extra?: string) => (
    <Link href={href} className={`card !p-3 flex items-center justify-between gap-2 text-sm hover:border-teal-500 ${off ? "opacity-60" : ""}`}><span><b>{title}</b>{extra && <span className="muted"> · {extra}</span>}{off && <span className="badge ml-2">disabled</span>}</span><span className="badge">{n} q</span></Link>
  );
  return (
    <Shell title="Case-taking question bank" wide>
      <p className="mb-3 text-sm muted">Live configuration v{version} · {all} questions · {cfg.safety_alerts.length} safety alerts. Every change creates a new version and is used by the patient questionnaire immediately. <Link className="underline" href="/admin/questions">Legacy question builder</Link> · <a className="underline" href="/admin/questions/bank/export">Download JSON</a></p>
      {!fromDb && <p className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">The database has no active configuration (migration 0014 not applied). Showing the bundled JSON read-only.</p>}
      {issues.length > 0 && <details className="mb-4 card !p-3 text-sm" open={issues.some((i) => i.level === "error")}><summary className="cursor-pointer font-semibold">Integrity check: {issues.filter((i) => i.level === "error").length} errors, {issues.filter((i) => i.level === "warn").length} warnings</summary><ul className="mt-2 list-disc pl-5">{issues.map((i, k) => <li key={k} className={i.level === "error" ? "text-red-700" : "text-amber-700"}>{i.msg}</li>)}</ul></details>}

      <h2 className="mb-2 font-semibold">Sections (in patient flow order)</h2>
      <div className="space-y-2">{order.map((id) => { const s = cfg.sections.find((x) => x.id === id)!; return (
        <div key={id} className="flex items-center gap-2"><div className="flex-1">{row(`/admin/questions/bank/sec.${id}`, s.title?.en ?? id, s.questions.length, s.enabled === false, id === cfg.engine.complaint_section ? "repeated for each complaint" : id)}</div>
          {(["up", "down"] as const).map((d) => <form key={d} action={moveSection}><input type="hidden" name="id" value={id} /><input type="hidden" name="dir" value={d} /><SubmitButton className="btn-outline btn-sm" aria-label={`move ${d}`}>{d === "up" ? "↑" : "↓"}</SubmitButton></form>)}</div>); })}</div>

      <h2 className="mb-2 mt-5 font-semibold">Complaint modules (branching by chief-complaint category)</h2>
      <div className="grid gap-2 sm:grid-cols-2">{Object.entries(cfg.complaint_question_modules).map(([k, m]) => <div key={k}>{row(`/admin/questions/bank/mod.${k}`, k.replace(/_/g, " "), m.questions.length, m.enabled === false, [m.sensitive && "sensitive", m.display_when && "conditional", cfg.engine.unmapped_modules.includes(k) && "not mapped to a category"].filter(Boolean).join(", "))}</div>)}</div>

      <h2 className="mb-2 mt-5 font-semibold">Clinician-only sections (never shown to patients)</h2>
      <div className="grid gap-2 sm:grid-cols-2">{cfg.clinician_only.sections.map((s) => <div key={s.id}>{row(`/admin/questions/bank/co.${s.id}`, s.title?.en ?? s.id, s.questions.length, s.enabled === false)}</div>)}</div>

      <form action={addGroup} className="card mt-5 grid gap-2 sm:grid-cols-5"><b className="sm:col-span-5">Add a section / module / clinician group</b>
        <select name="kind" className={inp}><option value="sec">Section</option><option value="mod">Complaint module</option><option value="co">Clinician group</option></select>
        <input name="id" required placeholder="id_with_underscores" className={inp} /><input name="title_bn" placeholder="শিরোনাম" className={inp} /><input name="title_en" placeholder="Title" className={inp} /><SubmitButton className="btn">Add</SubmitButton></form>

      <div className="card mt-5 space-y-2"><b>Advanced rules (JSON)</b>
        <div className="flex flex-wrap gap-1">{ADV.map((k) => <Link key={k} href={`/admin/questions/bank?adv=${k}`} className={adv === k ? "btn btn-sm" : "btn-outline btn-sm"}>{k}</Link>)}</div>
        <p className="muted text-xs">engine = section order, category→module branching, UI text. safety_alerts / red_flag_rules = emergency triggers. Saved only if the whole configuration passes validation.</p>
        <form action={saveAdvanced} className="grid gap-2"><input type="hidden" name="key" value={adv} /><textarea name="json" defaultValue={JSON.stringify((cfg as any)[adv], null, 1)} spellCheck={false} className={`${inp} min-h-[260px] font-mono text-xs`} /><SubmitButton className="btn">Save {adv}</SubmitButton></form></div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <form action={importConfigFile} className="card grid gap-2"><b>Import configuration JSON</b><input type="file" name="file" accept=".json,application/json" required className="text-sm" /><p className="muted text-xs">Replaces the whole question bank (kept as a new version, so it can be restored).</p><SubmitButton className="btn-outline">Import</SubmitButton></form>
        <div className="card grid gap-2"><b>Versions</b>
          <ul className="space-y-1 text-sm">{versions?.map((v) => <li key={v.version} className="flex items-center justify-between gap-2"><span>v{v.version}{v.is_active && <span className="badge ml-1">active</span>} <span className="muted text-xs">{v.note} · {new Date(v.created_at).toLocaleString()}</span></span>{!v.is_active && <form action={restoreVersion}><input type="hidden" name="version" value={v.version} /><SubmitButton className="btn-outline btn-sm">Restore</SubmitButton></form>}</li>)}</ul>
          <form action={restoreDefault}><SubmitButton className="btn-outline btn-sm">Restore bundled default JSON</SubmitButton></form></div>
      </div>
    </Shell>
  );
}
