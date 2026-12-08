import { cookies } from "next/headers";
import defaultConfig from "@/config/case-taking.default.json";
import { normalizeConfig, newState, type Config, type Lang, type State } from "@/lib/caseEngine";

export async function siteLang(): Promise<Lang> { return (await cookies()).get("lang")?.value === "en" ? "en" : "bn"; }

/** Live, admin-edited configuration from the database (falls back to the bundled JSON only if no row exists). */
export async function getConfig(supabase: any): Promise<{ version: number; config: Config; fromDb: boolean }> {
  const { data } = await supabase.from("case_configs").select("version,config").eq("is_active", true).maybeSingle();
  if (data?.config) return { version: data.version, config: normalizeConfig(data.config), fromDb: true };
  return { version: 0, config: normalizeConfig(defaultConfig), fromDb: false };
}

export async function loadState(supabase: any, caseId: string, lang: Lang): Promise<{ state: State; updatedAt: string | null }> {
  const [{ data: c }, { data: cps }, { data: rs }] = await Promise.all([
    supabase.from("patient_cases").select("meta,lang,updated_at").eq("id", caseId).maybeSingle(),
    supabase.from("case_complaints").select("id,position,category").eq("case_id", caseId).order("position"),
    supabase.from("case_responses").select("scope,question_code,value").eq("case_id", caseId),
  ]);
  const st = newState((c?.lang as Lang) ?? lang);
  if (cps?.length) st.complaints = cps.map((x: any, i: number) => ({ id: x.id, position: i, category: x.category }));
  for (const r of rs ?? []) (st.answers[r.scope] ??= {})[r.question_code] = r.value;
  st.meta = (c?.meta as any) ?? {};
  return { state: st, updatedAt: c?.updated_at ?? null };
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
