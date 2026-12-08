import { redirect } from "next/navigation";
import { finish } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function add(fd: FormData) {
  "use server";
  const s = await createClient();
  const raw = String(fd.get("value")); let value: unknown = raw;
  try { value = JSON.parse(raw); } catch {}
  const { error } = await s.from("question_rules").insert({ target_question_id: String(fd.get("target")), source_question_id: String(fd.get("source")), operator: String(fd.get("op")), value });
  return finish("/admin/rules", error, "Done successfully");
}
async function del(fd: FormData) { "use server"; const s = await createClient(); await s.from("question_rules").delete().eq("id", String(fd.get("id"))); redirect("/admin/rules"); }
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await createClient();
  const { data: ok } = await s.rpc("is_admin"); if (!ok) redirect("/dashboard");
  const { data: qs } = await s.from("questions").select("id,label_bn,code");
  const { data: rules } = await s.from("question_rules").select("*");
  const name = (id: string) => qs?.find((q) => q.id === id)?.label_bn ?? id;
  return (<Shell title="Conditional Rules">{error && <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <p className="mb-2 text-xs">Show TARGET question only when SOURCE answer matches. Value: plain text (e.g. yes) or JSON (e.g. ["a","b"] for "in").</p>
    <form action={add} className="grid gap-2 card !p-3"><select name="target" className={inp}>{qs?.map((q) => <option key={q.id} value={q.id}>Show: {q.label_bn}</option>)}</select><select name="source" className={inp}>{qs?.map((q) => <option key={q.id} value={q.id}>When: {q.label_bn}</option>)}</select>
      <select name="op" className={inp}>{["eq", "neq", "in", "gt", "lt"].map((o) => <option key={o}>{o}</option>)}</select><input name="value" required placeholder="Value" className={inp} /><SubmitButton className="btn w-full">Add rule</SubmitButton></form>
    <ul className="mt-4 space-y-2">{rules?.map((r) => <li key={r.id} className="flex justify-between card !p-3 text-sm"><span>Show “{name(r.target_question_id)}” when “{name(r.source_question_id)}” {r.operator} {JSON.stringify(r.value)}</span><form action={del}><input type="hidden" name="id" value={r.id} /><SubmitButton className="btn-outline !px-3 !py-1">✕</SubmitButton></form></li>)}</ul></Shell>);
}
