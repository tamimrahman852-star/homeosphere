import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import CaseEngine from "@/components/CaseEngine";
import { createClient } from "@/lib/supabase/server";
import { getConfig, loadState, siteLang, UUID_RE } from "@/lib/caseServer";
import { newState, tr, ui } from "@/lib/caseEngine";
export const dynamic = "force-dynamic";

export default async function NewCase({ searchParams }: { searchParams: Promise<{ case?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const lang = await siteLang();
  const { config, version } = await getConfig(supabase);
  let caseId = sp.case ?? "", mode: "patient" | "doctor" = "patient";

  if (caseId) {
    if (!UUID_RE.test(caseId)) notFound();
    const { data: c } = await supabase.from("patient_cases").select("id,patient_id,status").eq("id", caseId).maybeSingle();
    if (!c) notFound();
    if (c.patient_id === user.id) { if (c.status !== "draft") redirect(`/cases/${caseId}`); }
    else {
      const { data: okDoc } = await supabase.rpc("case_is_assigned_doctor", { p_case: caseId });
      if (!okDoc) redirect("/cases");
      mode = "doctor";
    }
  } else {
    const { data: d } = await supabase.from("patient_cases").select("id").eq("patient_id", user.id).eq("status", "draft").eq("engine", true).maybeSingle();
    if (d) caseId = d.id;
    else {
      let created = await supabase.from("patient_cases").insert({ patient_id: user.id, engine: true, lang, config_version: version }).select("id").single();
      if (created.error) created = await supabase.from("patient_cases").select("id").eq("patient_id", user.id).eq("status", "draft").eq("engine", true).single() as any;
      if (!created.data) throw new Error(created.error?.message ?? "Could not start a case");
      caseId = created.data.id;
      const { data: prof } = await supabase.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle();
      const st = newState(lang);
      if (prof?.full_name) st.answers.global.p_name = prof.full_name;
      if (prof?.phone) st.answers.global.p_phone = prof.phone;
      st.answers[st.complaints[0].id] = {};
      st.meta.started_at = new Date().toISOString();
      await supabase.rpc("save_case_state", { p_case: caseId, p_state: { ...st, config_version: version } });
    }
  }
  const { state, updatedAt } = await loadState(supabase, caseId, lang);
  const { data: doctors } = mode === "patient" ? await supabase.rpc("list_doctors") : { data: [] };
  return (
    <Shell wide>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-teal-800 dark:text-teal-300">{tr(config.engine.ui.title, lang)}</h1>
          <p className="muted text-xs">{ui(config, "disclaimer", lang)}</p>
        </div>
        <Link href={mode === "doctor" ? `/cases/${caseId}` : "/cases"} className="btn-outline btn-sm">{mode === "doctor" ? ui(config, "back_to_case", lang) : lang === "bn" ? "আমার কেসগুলো" : "My cases"}</Link>
      </div>
      <CaseEngine config={config} caseId={caseId} userId={user.id} initial={state} serverUpdatedAt={updatedAt} mode={mode} doctors={(doctors as any[]) ?? []} />
    </Shell>
  );
}
