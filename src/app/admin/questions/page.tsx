import Link from "next/link";
import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { Shell } from "@/components/Shell";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
async function addQuestion(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const { data: q, error } = await supabase.from("questions").insert({
    category_id: String(fd.get("category_id")), code: String(fd.get("code")).trim(), type: String(fd.get("type")),
    label_bn: String(fd.get("label_bn")), label_en: String(fd.get("label_en") || "") || null,
    is_required: fd.get("is_required") === "on", sort_order: Number(fd.get("sort_order") || 0), needs_review: false,
  }).select("id").single();
  if (error) redirect("/admin/questions?error=" + encodeURIComponent(error.message));
  const opts = String(fd.get("options") || "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (opts.length) await supabase.from("question_options").insert(opts.map((l, i) => { const [value, label] = l.split("|"); return { question_id: q.id, value: value.trim(), label_bn: (label ?? value).trim(), sort_order: i }; }));
  await flash("success", "Question added");
  redirect("/admin/questions");
}
async function toggle(fd: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.from("questions").update({ is_active: fd.get("active") !== "true" }).eq("id", String(fd.get("id")));
  await flash("success", "Updated");
  redirect("/admin/questions");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  const { error } = await searchParams;
  const { data: cats } = await supabase.from("question_categories").select("id,label_bn").order("sort_order");
  const { data: qs } = await supabase.from("questions").select("id,code,label_bn,type,is_active,needs_review").order("sort_order");
  const inp = "field";
  return (
    <Shell>
      <h1 className="text-gradient mb-6 text-[1.75rem] font-bold sm:text-4xl">Question Builder</h1>
      <Link href="/admin/questions/bank" className="card card-hover mb-4 flex items-center justify-between gap-3 text-sm"><span><b>Case-taking question bank (JSON engine)</b><br /><span className="muted">Edit the questions, options, conditions, alerts and flow used by /cases/new. Changes apply instantly.</span></span><span className="btn btn-sm">Open</span></Link>
      <p className="muted mb-3 text-xs">Legacy question list (older cases only):</p>
      {error && <p className="alert-error">{error}</p>}
      <form action={addQuestion} className="grid gap-2 card">
        <select name="category_id" required className={inp}>{cats?.map((c) => <option key={c.id} value={c.id}>{c.label_bn}</option>)}</select>
        <input name="code" required placeholder="unique code e.g. headache_site" className={inp} />
        <select name="type" className={inp}>{["text","single_choice","multiple_choice","yes_no","number","date","rating"].map((t) => <option key={t}>{t}</option>)}</select>
        <input name="label_bn" required placeholder="প্রশ্ন (Bengali)" className={inp} />
        <input name="label_en" placeholder="Question (English)" className={inp} />
        <textarea name="options" placeholder={"Options for choice types, one per line: value|বাংলা লেবেল"} className={inp} />
        <input name="sort_order" type="number" placeholder="Order" className={inp} />
        <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium"><input type="checkbox" name="is_required" className="h-4 w-4 accent-teal-700" /> Required</label>
        <SubmitButton className="btn w-full">Add question</SubmitButton>
      </form>
      <ul className="mt-6 space-y-2">
        {qs?.map((q) => (
          <li key={q.id} className="card flex items-center justify-between gap-3 !p-3.5 text-sm">
            <span className="min-w-0">{q.label_bn} <code className="text-xs text-slate-500">({q.code}, {q.type})</code>{q.needs_review && <b className="ml-2 text-amber-600">needs review</b>}</span>
            <form action={toggle} className="shrink-0"><input type="hidden" name="id" value={q.id} /><input type="hidden" name="active" value={String(q.is_active)} /><SubmitButton className="btn-outline btn-sm">{q.is_active ? "Disable" : "Enable"}</SubmitButton></form>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
