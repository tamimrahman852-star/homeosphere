import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import { Shell } from "@/components/Shell";
import { createClient } from "@/lib/supabase/server";
import CaseForm from "@/components/CaseForm";
import { isVisible, isEmpty } from "@/lib/visibility";
export const dynamic = "force-dynamic";

async function load() {
  const supabase = await createClient();
  const [{ data: qs }, { data: options }, { data: rules }] = await Promise.all([
    supabase.from("questions").select("id,type,label_bn,label_en,is_required,sort_order,question_categories(label_bn,sort_order)").eq("is_active", true),
    supabase.from("question_options").select("question_id,value,label_bn,is_emergency").order("sort_order"),
    supabase.from("question_rules").select("*"),
  ]);
  const questions = (qs ?? []).map((q: any) => ({ ...q, category: q.question_categories?.label_bn ?? "", catOrder: q.question_categories?.sort_order ?? 0 }))
    .sort((x: any, y: any) => x.catOrder - y.catOrder || x.sort_order - y.sort_order);
  return { supabase, questions, options: options ?? [], rules: (rules ?? []) as any[] };
}

async function save(fd: FormData) {
  "use server";
  const { supabase, questions, rules } = await load();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const answers = JSON.parse(String(fd.get("answers") ?? "{}")) as Record<string, unknown>;
  const submit = fd.get("mode") === "submit";
  let { data: draft } = await supabase.from("patient_cases").select("id").eq("status", "draft").eq("patient_id", user.id).maybeSingle();
  if (!draft) {
    const { data, error } = await supabase.from("patient_cases").insert({ patient_id: user.id }).select("id").single();
    if (error) throw error;
    draft = data;
  }
  const valid = new Set(questions.map((q: any) => q.id));
  const rows = Object.entries(answers).filter(([id, v]) => valid.has(id) && !isEmpty(v)).map(([question_id, value]) => ({ case_id: draft!.id, question_id, value }));
  await supabase.from("case_answers").delete().eq("case_id", draft.id);
  if (rows.length) { const { error } = await supabase.from("case_answers").insert(rows); if (error) throw error; }
  if (submit) {
    const vis = questions.filter((q: any) => isVisible(q.id, rules, answers));
    if (vis.some((q: any) => q.is_required && isEmpty(answers[q.id]))) redirect("/cases/new?error=required");
    const snapshot = vis.map((q: any) => ({ id: q.id, label_bn: q.label_bn, label_en: q.label_en, answer: answers[q.id] ?? null }));
    await supabase.from("patient_cases").update({ status: "submitted", submitted_at: new Date().toISOString(), questionnaire_snapshot: snapshot }).eq("id", draft.id);
    await flash("success", "Saved successfully / সংরক্ষিত হয়েছে");
    redirect("/dashboard");
  }
  await flash("success", "Saved successfully / সংরক্ষিত হয়েছে");
  redirect("/cases/new?saved=1");
}

export default async function NewCase({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, questions, options, rules } = await load();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: draft } = await supabase.from("patient_cases").select("id").eq("status", "draft").eq("patient_id", user.id).maybeSingle();
  const initial: Record<string, unknown> = {};
  if (draft) { const { data } = await supabase.from("case_answers").select("question_id,value").eq("case_id", draft.id); data?.forEach((r) => (initial[r.question_id] = r.value)); }
  return (
    <Shell>
      <h1 className="mb-2 text-2xl font-bold text-teal-800 dark:text-teal-300">Case taking</h1>
      <p className="mb-4 text-xs text-slate-500">Information collected here is for clinician review. It is not a diagnosis or prescription.</p>
      {sp.saved && <p className="mb-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">Draft saved.</p>}
      {sp.error && <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">Please answer all required questions.</p>}
      <CaseForm questions={questions} options={options} rules={rules} initial={initial} action={save} />
    </Shell>
  );
}
