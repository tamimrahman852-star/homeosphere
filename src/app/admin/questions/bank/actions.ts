"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { getConfig } from "@/lib/caseServer";
import defaultConfig from "@/config/case-taking.default.json";
import { findGroup, normalizeConfig, validateConfig, type Config, type Container, type Opt, type Q } from "@/lib/caseEngine";

const BASE = "/admin/questions/bank";
type GroupKind = "sec" | "mod" | "co";

/** Load live config -> mutate -> validate -> save as a new version (admin only). The engine reads the same row, so changes apply immediately. */
async function mutate(back: string, note: string, fn: (cfg: Config) => string | void, ok = "Saved. The questionnaire engine uses this change immediately.") {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/dashboard");
  const { config } = await getConfig(supabase);
  const msg = fn(config);
  if (msg) { await flash("error", msg); redirect(back); }
  const errs = validateConfig(config).filter((i) => i.level === "error");
  if (errs.length) { await flash("error", "Not saved: " + errs.slice(0, 3).map((e) => e.msg).join(" | ")); redirect(back); }
  const { error } = await supabase.rpc("save_case_config", { p_config: config, p_note: note });
  await flash(error ? "error" : "success", error ? error.message : ok);
  redirect(back);
}
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (v: string) => (v === "" || !Number.isFinite(Number(v)) ? undefined : Number(v));
function parseOptions(text: string): Opt[] {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [value, bn, en, flag] = l.split("|").map((x) => x.trim());
    const o: Opt = { value, label: { bn: bn || value, en: en || bn || value } };
    if (flag && /^(text|other|1|true)$/i.test(flag)) o.requires_text = true;
    return o;
  });
}
function readQuestion(fd: FormData, base?: Q): Q | string {
  const q: Q = { ...(base ?? {}), id: s(fd, "id") || base?.id || "", type: s(fd, "type"), prompt: { bn: s(fd, "prompt_bn"), en: s(fd, "prompt_en") } } as Q;
  q.required = fd.get("required") === "on";
  q.enabled = fd.get("enabled") === "on" ? undefined : false; if (q.enabled === undefined) delete q.enabled;
  q.sensitive = fd.get("sensitive") === "on" ? true : undefined; if (!q.sensitive) delete q.sensitive;
  for (const [k, f] of [["min", "min"], ["max", "max"]] as const) { const v = num(s(fd, f)); if (v === undefined) { delete (q as any)[k]; delete (q as any)[k === "min" ? "minimum" : "maximum"]; } else (q as any)[k] = v; }
  const opts = s(fd, "options");
  if (["single_choice", "multiple_choice"].includes(q.type)) q.options = parseOptions(opts); else delete q.options;
  const dw = s(fd, "display_when");
  if (dw) { try { const j = JSON.parse(dw); if (typeof j !== "object" || Array.isArray(j)) throw 0; q.display_when = j; } catch { return `Invalid condition JSON for ${q.id}`; } } else delete q.display_when;
  const fu = s(fd, "follow_up").split(",").map((x) => x.trim()).filter(Boolean);
  if (fu.length) q.follow_up_if_yes = fu; else delete q.follow_up_if_yes;
  const ifno = s(fd, "if_no"); if (ifno) q.if_no = ifno; else delete q.if_no;
  return q;
}

export async function saveQuestion(fd: FormData) {
  const g = s(fd, "group"), id = s(fd, "orig"), back = `${BASE}/${g}`;
  await mutate(back, `edit ${id}`, (cfg) => {
    const grp = findGroup(cfg, g); const i = grp?.questions.findIndex((q) => q.id === id) ?? -1;
    if (!grp || i < 0) return "Question not found";
    const q = readQuestion(fd, grp.questions[i]); if (typeof q === "string") return q;
    if (q.id !== id && grp.questions.some((x) => x.id === q.id)) return "That id already exists";
    grp.questions[i] = q;
  });
}
export async function addQuestion(fd: FormData) {
  const g = s(fd, "group"), back = `${BASE}/${g}`;
  await mutate(back, `add ${s(fd, "id")}`, (cfg) => {
    const grp = findGroup(cfg, g); if (!grp) return "Group not found";
    const q = readQuestion(fd); if (typeof q === "string") return q;
    if (!q.id) return "Question id is required";
    grp.questions.push(q);
  }, "Question added.");
}
export async function moveQuestion(fd: FormData) {
  const g = s(fd, "group"), id = s(fd, "id"), d = s(fd, "dir") === "up" ? -1 : 1;
  await mutate(`${BASE}/${g}`, `move ${id}`, (cfg) => {
    const qs = findGroup(cfg, g)?.questions; if (!qs) return "Group not found";
    const i = qs.findIndex((q) => q.id === id), j = i + d; if (i < 0 || j < 0 || j >= qs.length) return;
    [qs[i], qs[j]] = [qs[j], qs[i]];
  }, "Order updated.");
}
export async function toggleQuestion(fd: FormData) {
  const g = s(fd, "group"), id = s(fd, "id");
  await mutate(`${BASE}/${g}`, `toggle ${id}`, (cfg) => { const q = findGroup(cfg, g)?.questions.find((x) => x.id === id); if (!q) return "Question not found"; if (q.enabled === false) delete q.enabled; else q.enabled = false; }, "Updated.");
}
export async function deleteQuestion(fd: FormData) {
  const g = s(fd, "group"), id = s(fd, "id");
  await mutate(`${BASE}/${g}`, `delete ${id}`, (cfg) => {
    const grp = findGroup(cfg, g); if (!grp) return "Group not found";
    grp.questions = grp.questions.filter((q) => q.id !== id);
    for (const q of grp.questions) if (q.follow_up_if_yes) { q.follow_up_if_yes = q.follow_up_if_yes.filter((x) => x !== id); if (!q.follow_up_if_yes.length) delete q.follow_up_if_yes; }
  }, "Question deleted.");
}
export async function saveGroup(fd: FormData) {
  const g = s(fd, "group");
  await mutate(`${BASE}/${g}`, `edit group ${g}`, (cfg) => {
    const grp = findGroup(cfg, g); if (!grp) return "Group not found";
    if (s(fd, "title_bn") || s(fd, "title_en")) grp.title = { bn: s(fd, "title_bn"), en: s(fd, "title_en") };
    if (fd.get("enabled") === "on") delete grp.enabled; else grp.enabled = false;
    if (g.startsWith("mod.")) {
      grp.sensitive = fd.get("sensitive") === "on" ? true : undefined; if (!grp.sensitive) delete grp.sensitive;
      const dw = s(fd, "display_when");
      if (dw) { try { grp.display_when = JSON.parse(dw); } catch { return "Invalid condition JSON"; } } else delete grp.display_when;
    }
  }, "Group saved.");
}
export async function moveSection(fd: FormData) {
  const id = s(fd, "id"), d = s(fd, "dir") === "up" ? -1 : 1;
  await mutate(BASE, `reorder ${id}`, (cfg) => {
    const o = cfg.engine.section_order, i = o.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
  }, "Section order updated.");
}
export async function addGroup(fd: FormData) {
  const kind = s(fd, "kind") as GroupKind, id = s(fd, "id");
  await mutate(BASE, `add group ${id}`, (cfg) => {
    if (!/^[a-z0-9_]+$/.test(id)) return "Use lowercase letters, digits and underscores for the id";
    const c: Container = { id, title: { bn: s(fd, "title_bn") || id, en: s(fd, "title_en") || id }, questions: [] };
    if (kind === "sec") { if (cfg.sections.some((x) => x.id === id)) return "Section id exists"; cfg.sections.push(c); cfg.engine.section_order.push(id); }
    else if (kind === "mod") { if (cfg.complaint_question_modules[id]) return "Module id exists"; cfg.complaint_question_modules[id] = c; }
    else { if (cfg.clinician_only.sections.some((x) => x.id === id)) return "Clinician group id exists"; cfg.clinician_only.sections.push(c); }
  }, "Group added.");
}
export async function deleteGroup(fd: FormData) {
  const g = s(fd, "group"), [k, ...r] = g.split("."), id = r.join(".");
  await mutate(BASE, `delete group ${g}`, (cfg) => {
    if (id === cfg.engine.complaint_section) return "The complaint section cannot be deleted";
    if (k === "sec") { cfg.sections = cfg.sections.filter((x) => x.id !== id); cfg.engine.section_order = cfg.engine.section_order.filter((x) => x !== id); }
    else if (k === "mod") { delete cfg.complaint_question_modules[id]; for (const c of Object.keys(cfg.engine.category_modules)) cfg.engine.category_modules[c] = cfg.engine.category_modules[c].filter((m) => m !== id); cfg.engine.global_modules = cfg.engine.global_modules.filter((m) => m !== id); }
    else cfg.clinician_only.sections = cfg.clinician_only.sections.filter((x) => x.id !== id);
  }, "Group deleted.");
}
const ADV = ["engine", "safety_alerts", "red_flag_rules", "defaults", "global_rules", "ui_metadata"];
export async function saveAdvanced(fd: FormData) {
  const key = s(fd, "key");
  await mutate(`${BASE}?adv=${key}`, `advanced ${key}`, (cfg) => {
    if (!ADV.includes(key)) return "Not editable here";
    try { (cfg as any)[key] = JSON.parse(String(fd.get("json") ?? "")); } catch (e: any) { return "Invalid JSON: " + e.message; }
  });
}
export async function importConfigFile(fd: FormData) {
  const f = fd.get("file");
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/dashboard");
  if (!f || typeof f === "string" || !f.size || f.size > 3_000_000) { await flash("error", "Choose a JSON file (max 3 MB)"); redirect(BASE); }
  let raw: any; try { raw = JSON.parse(await (f as File).text()); } catch { await flash("error", "File is not valid JSON"); redirect(BASE); }
  const { config: cur } = await getConfig(supabase);
  if (!raw.engine) raw.engine = cur.engine; // keep flow mapping when an original V4 file is uploaded
  const cfg = normalizeConfig(raw);
  const errs = validateConfig(cfg).filter((i) => i.level === "error");
  if (errs.length) { await flash("error", "Not imported: " + errs.slice(0, 3).map((e) => e.msg).join(" | ")); redirect(BASE); }
  const { error } = await supabase.rpc("save_case_config", { p_config: cfg, p_note: "import " + (f as File).name });
  await flash(error ? "error" : "success", error ? error.message : "Configuration imported and active.");
  redirect(BASE);
}
export async function restoreDefault() {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/dashboard");
  const { error } = await supabase.rpc("save_case_config", { p_config: normalizeConfig(defaultConfig), p_note: "restore bundled default" });
  await flash(error ? "error" : "success", error ? error.message : "Default configuration restored (as a new version).");
  redirect(BASE);
}
export async function restoreVersion(fd: FormData) {
  const v = Number(fd.get("version"));
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/dashboard");
  const { data } = await supabase.from("case_configs").select("config").eq("version", v).maybeSingle();
  if (!data) { await flash("error", "Version not found"); redirect(BASE); }
  const { error } = await supabase.rpc("save_case_config", { p_config: data!.config, p_note: `restore v${v}` });
  await flash(error ? "error" : "success", error ? error.message : `Version ${v} restored as the newest version.`);
  redirect(BASE);
}
