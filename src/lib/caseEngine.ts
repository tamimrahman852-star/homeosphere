// Dynamic case-taking engine. Pure functions only (safe on client and server).
// The JSON configuration is the single source of truth: nothing clinical is hardcoded here.

export type Lang = "bn" | "en";
export type L = { bn: string; en: string };
export type Opt = { value: string; label: L; requires_text?: boolean };
export type Cond = { all?: Cond[]; any?: Cond[]; not?: Cond; field?: string; operator?: string; value?: unknown };
export type Q = {
  id: string; type: string; prompt: L; required?: boolean; enabled?: boolean; options?: Opt[];
  min?: number; max?: number; minimum?: number; maximum?: number; follow_up_if_yes?: string[]; display_when?: Cond;
  if_no?: string; accept?: string[]; safety_priority?: string; sensitive?: boolean;
};
export type Container = { id: string; title?: L; enabled?: boolean; sensitive?: boolean; display_when?: Cond; questions: Q[] };
export type Alert = { id: string; trigger: { field_any?: string[]; equals?: unknown; contains_any?: string[] }; severity: string; acknowledgement_required?: boolean; message: L; action: L };
export type RedFlag = { id: string; fields: string[]; equals?: unknown; contains_any?: string[]; severity: string; alert_id: string; action: string };
export type Config = {
  schema_version: string; defaults: any; sections: Container[]; complaint_question_modules: Record<string, Container>;
  safety_alerts: Alert[]; red_flag_rules: RedFlag[]; clinician_only: { visibility: string; sections: Container[] };
  engine: {
    section_order: string[]; complaint_section: string; category_modules: Record<string, string[]>; global_modules: string[];
    unmapped_modules: string[]; section_when: Record<string, Cond>; body_locations: L[]; body_location_values: string[];
    emergency_number: string; ui: Record<string, L>;
  };
  [k: string]: any;
};
export type Complaint = { id: string; position: number; category: string | null };
export type Meta = { step?: string; ack?: Record<string, { at: string; source: string }>; skipped?: Record<string, boolean>; override?: string; started_at?: string };
export type State = { answers: Record<string, Record<string, any>>; complaints: Complaint[]; meta: Meta; lang: Lang };
export type Step =
  | { kind: "q"; key: string; scope: string; q: Q; section: string; module?: string; sensitive: boolean; complaintIndex?: number }
  | { kind: "more"; key: string; section: string }
  | { kind: "review"; key: string; section: string };

export const tr = (l: Partial<L> | undefined, lang: Lang) => (l && (l[lang] || l.bn || l.en)) || "";
export const ui = (cfg: Config, k: string, lang: Lang) => tr(cfg.engine.ui[k], lang) || k;
export const OTHER = "__other";
export const SKIP_VALUE = "prefer_not_to_say";

/** Accepts config in the uploaded shape (lists for some modules) and returns the canonical shape. */
export function normalizeConfig(raw: any): Config {
  const cfg = JSON.parse(JSON.stringify(raw));
  const mods: Record<string, Container> = {};
  for (const [k, v] of Object.entries<any>(cfg.complaint_question_modules ?? {})) {
    mods[k] = Array.isArray(v) ? { id: k, questions: v } : { id: k, ...v, questions: v.questions ?? [] };
  }
  cfg.complaint_question_modules = mods;
  cfg.sections = (cfg.sections ?? []).map((s: any) => ({ ...s, questions: s.questions ?? [] }));
  cfg.clinician_only = { visibility: "clinician_role_only", ...(cfg.clinician_only ?? {}), sections: (cfg.clinician_only?.sections ?? []).map((s: any) => ({ ...s, questions: s.questions ?? [] })) };
  cfg.safety_alerts ??= []; cfg.red_flag_rules ??= [];
  cfg.engine ??= {};
  const e = cfg.engine;
  e.section_order ??= cfg.sections.map((s: Container) => s.id); e.complaint_section ??= "main_complaints";
  e.category_modules ??= {}; e.global_modules ??= []; e.unmapped_modules ??= []; e.section_when ??= {};
  e.body_locations ??= []; e.body_location_values ??= []; e.emergency_number ??= "999"; e.ui ??= {};
  return cfg as Config;
}

export function newState(lang: Lang = "bn"): State {
  return { answers: { global: {} }, complaints: [newComplaint(0)], meta: {}, lang };
}
export function newComplaint(position: number): Complaint {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "00000000-0000-4000-8000-" + Math.random().toString(16).slice(2, 14).padEnd(12, "0");
  return { id, position, category: null };
}

// ---------- values ----------
export const isEmptyValue = (v: unknown): boolean => {
  if (v === undefined || v === null) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.values(v as object).every((x) => x === "" || x === undefined || x === null);
  return false;
};
export function getAnswer(st: State, scope: string, code: string): any {
  const own = st.answers[scope]?.[code];
  if (!isEmptyValue(own) || scope === "global") return own;
  return st.answers.global?.[code];
}

// ---------- conditions ----------
function cmp(v: unknown, op: string, want: unknown): boolean {
  const vals = Array.isArray(v) ? v : [v];
  const empty = isEmptyValue(v);
  switch (op) {
    case "equals": return vals.some((x) => x === want || (typeof x === "number" && Number(want) === x));
    case "not_equals": return !vals.some((x) => x === want);
    case "in": return Array.isArray(want) && vals.some((x) => (want as unknown[]).includes(x));
    case "not_in": return !(Array.isArray(want) && vals.some((x) => (want as unknown[]).includes(x)));
    case "contains": return vals.includes(want);
    case "contains_any": return Array.isArray(want) && vals.some((x) => (want as unknown[]).includes(x));
    case "exists": return !empty;
    case "not_exists": return empty;
    case "lt": return !empty && Number(v) < Number(want);
    case "lte": return !empty && Number(v) <= Number(want);
    case "gt": return !empty && Number(v) > Number(want);
    case "gte": return !empty && Number(v) >= Number(want);
    default: return false;
  }
}
export function evalCond(c: Cond | undefined, get: (field: string) => unknown): boolean {
  if (!c) return true;
  if (c.all) return c.all.every((x) => evalCond(x, get));
  if (c.any) return c.any.some((x) => evalCond(x, get));
  if (c.not) return !evalCond(c.not, get);
  if (!c.field) return true;
  return cmp(get(c.field), c.operator ?? "equals", c.value);
}

// ---------- options ----------
const SAFETY_YESNO = (q: Q) => q.type === "yes_no" && !!q.safety_priority;
export function effectiveOptions(cfg: Config, q: Q): Opt[] {
  if (q.type === "body_location") {
    const base = cfg.engine.body_location_values.map((v, i) => ({ value: v, label: cfg.engine.body_locations[i] ?? { bn: v, en: v } }));
    return [...base, ...otherOpt(cfg)];
  }
  if (q.type !== "single_choice" && q.type !== "multiple_choice") return [];
  const opts = (q.options ?? []).map((o) => (o.value === "other" ? { ...o, requires_text: true } : o));
  if (!cfg.defaults?.allow_other_text_for_options || SAFETY_YESNO(q) || opts.some((o) => o.value === "other")) return opts;
  return [...opts, ...otherOpt(cfg)];
}
function otherOpt(cfg: Config): Opt[] {
  const o = cfg.defaults?.other_option ?? { value: "other", label: { bn: "অন্যান্য", en: "Other" } };
  return [{ value: o.value, label: o.label, requires_text: true }];
}
export const selectedOther = (cfg: Config, q: Q, v: unknown) => {
  const need = effectiveOptions(cfg, q).filter((o) => o.requires_text).map((o) => o.value);
  const vals = Array.isArray(v) ? v : [v];
  return vals.some((x) => need.includes(x as string));
};

// ---------- flow ----------
const cat = (cfg: Config, id: string) => cfg.complaint_question_modules[id];

export function buildFlow(cfg: Config, st: State): Step[] {
  const eng = cfg.engine, steps: Step[] = [];
  const secs = new Map(cfg.sections.map((s) => [s.id, s]));
  const order = [...eng.section_order.filter((id) => secs.has(id)), ...cfg.sections.map((s) => s.id).filter((id) => !eng.section_order.includes(id))];
  const globalGet = (f: string) => getAnswer(st, "global", f);

  const push = (list: Q[], scope: string, section: string, module?: string, sensitive = false, complaintIndex?: number) => {
    const get = (f: string) => getAnswer(st, scope, f);
    const memo = new Map<string, boolean>();
    const byId = new Map(list.map((q) => [q.id, q]));
    const parentOf = (q: Q) => list.find((p) => p.follow_up_if_yes?.includes(q.id));
    const vis = (q: Q): boolean => {
      if (memo.has(q.id)) return memo.get(q.id)!;
      memo.set(q.id, false);
      let ok = q.enabled !== false && evalCond(q.display_when, get);
      const p = parentOf(q);
      if (ok && p) ok = vis(p) && get(p.id) === "yes";
      memo.set(q.id, ok);
      return ok;
    };
    let skipRest = false;
    const emit = (q: Q) => {
      steps.push({ kind: "q", key: `${scope}|${q.id}`, scope, q, section, module, sensitive: sensitive || !!q.sensitive, complaintIndex });
      if (q.if_no === "skip_section" && get(q.id) === "no") skipRest = true;
      for (const cid of q.follow_up_if_yes ?? []) { const c = byId.get(cid); if (c && vis(c)) emit(c); }
    };
    for (const q of list) {
      if (parentOf(q) && byId.has(parentOf(q)!.id)) continue; // follow-ups are emitted after their parent
      if (skipRest || !vis(q)) continue;
      emit(q);
    }
  };

  for (const sid of order) {
    const sec = secs.get(sid)!;
    if (sec.enabled === false) continue;
    if (eng.section_when[sid] && !evalCond(eng.section_when[sid], globalGet)) continue;
    if (sid === eng.complaint_section) {
      st.complaints.forEach((cp, i) => {
        const skey = `complaint:${cp.id}`;
        push(sec.questions, cp.id, skey, undefined, false, i);
        const c = getAnswer(st, cp.id, "c_category") as string | undefined;
        for (const m of c ? eng.category_modules[c] ?? [] : []) {
          const mod = cat(cfg, m);
          if (!mod || mod.enabled === false) continue;
          if (!evalCond(mod.display_when, (f) => getAnswer(st, cp.id, f))) continue;
          push(mod.questions, cp.id, skey, m, !!mod.sensitive, i);
        }
        if (i === st.complaints.length - 1) steps.push({ kind: "more", key: "more", section: skey });
      });
      for (const m of eng.global_modules) {
        const mod = cat(cfg, m);
        if (!mod || mod.enabled === false || !evalCond(mod.display_when, globalGet)) continue;
        push(mod.questions, "global", `module:${m}`, m, !!mod.sensitive);
      }
    } else push(sec.questions, "global", sid);
  }
  steps.push({ kind: "review", key: "review", section: "review" });
  return steps;
}

export const qSteps = (steps: Step[]) => steps.filter((s): s is Extract<Step, { kind: "q" }> => s.kind === "q");

export function sectionTitle(cfg: Config, st: State, key: string, lang: Lang): string {
  if (key.startsWith("complaint:")) {
    const id = key.slice(10), i = st.complaints.findIndex((c) => c.id === id);
    const c = st.complaints[i]?.category;
    const catQ = cfg.sections.find((s) => s.id === cfg.engine.complaint_section)?.questions.find((q) => q.id === "c_category");
    const label = catQ?.options?.find((o) => o.value === c)?.label;
    return `${ui(cfg, "complaint", lang)} ${i + 1}${label ? ` · ${tr(label, lang)}` : ""}`;
  }
  if (key.startsWith("module:")) return cfg.complaint_question_modules[key.slice(7)]?.id ?? key;
  if (key === "review") return ui(cfg, "review", lang);
  return tr(cfg.sections.find((s) => s.id === key)?.title, lang) || key;
}

// ---------- validation ----------
export const isAnswered = (st: State, s: Extract<Step, { kind: "q" }>) => {
  const v = st.answers[s.scope]?.[s.q.id];
  if (s.q.type === "duration") return !isEmptyValue((v as any)?.value);
  if (s.q.type === "height_weight") return !isEmptyValue((v as any)?.height_cm) || !isEmptyValue((v as any)?.weight_kg);
  return !isEmptyValue(v);
};
export const isSkipped = (st: State, s: Extract<Step, { kind: "q" }>) => !!st.meta.skipped?.[s.key];

export function validateStep(cfg: Config, st: State, s: Extract<Step, { kind: "q" }>, lang: Lang): string | null {
  const q = s.q, v = st.answers[s.scope]?.[q.id];
  if (isSkipped(st, s)) return null;
  if (!isAnswered(st, s)) return q.required ? ui(cfg, "required", lang) : null;
  if (q.type === "number" || q.type === "scale") {
    const n = Number(v);
    if (!Number.isFinite(n)) return ui(cfg, "invalid_number", lang);
    const lo = q.min ?? q.minimum, hi = q.max ?? q.maximum;
    if ((lo !== undefined && n < lo) || (hi !== undefined && n > hi)) return `${ui(cfg, "number_range", lang)} (${lo ?? "−∞"}–${hi ?? "∞"})`;
  }
  if (q.type === "duration") { const n = Number((v as any).value); const lo = q.min ?? q.minimum, hi = q.max ?? q.maximum; if (!Number.isFinite(n) || n < (lo ?? 0) || (hi !== undefined && n > hi)) return ui(cfg, "number_range", lang); }
  if (q.type === "height_weight") {
    const h = (v as any)?.height_cm, w = (v as any)?.weight_kg;
    if ((!isEmptyValue(h) && !(Number(h) > 20 && Number(h) < 280)) || (!isEmptyValue(w) && !(Number(w) > 1 && Number(w) < 500))) return ui(cfg, "number_range", lang);
  }
  if (selectedOther(cfg, q, v) && isEmptyValue(st.answers[s.scope]?.[q.id + OTHER])) return ui(cfg, "other_required", lang);
  return null;
}

// ---------- alerts ----------
export type ActiveAlert = { id: string; severity: string; message: L; action: L; ack_required: boolean; sources: string[]; rf_actions: string[] };
const rank: Record<string, number> = { critical: 0, urgent: 1 };

export function computeAlerts(cfg: Config, st: State, steps?: Step[]): ActiveAlert[] {
  const flow = qSteps(steps ?? buildFlow(cfg, st));
  const vals = new Map<string, unknown[]>();
  for (const s of flow) { const v = st.answers[s.scope]?.[s.q.id]; if (!isEmptyValue(v) && !isSkipped(st, s)) vals.set(s.q.id, [...(vals.get(s.q.id) ?? []), v]); }
  const hit = (fields: string[], equals?: unknown, any?: string[]) =>
    fields.some((f) => (vals.get(f) ?? []).some((v) => {
      const arr = Array.isArray(v) ? v : [v];
      return any ? arr.some((x) => any.includes(x as string)) : arr.some((x) => x === equals);
    }));
  const out = new Map<string, ActiveAlert>();
  const add = (id: string, severity: string, source: string, rf?: string) => {
    const def = cfg.safety_alerts.find((a) => a.id === id);
    const cur = out.get(id);
    if (cur) { cur.sources.push(source); if (rf) cur.rf_actions.push(rf); if ((rank[severity] ?? 9) < (rank[cur.severity] ?? 9)) cur.severity = severity; return; }
    out.set(id, {
      id, severity: def?.severity ?? severity, ack_required: def?.acknowledgement_required ?? true, sources: [source], rf_actions: rf ? [rf] : [],
      message: def?.message ?? { bn: "সম্ভাব্য জরুরি লক্ষণ শনাক্ত হয়েছে। দ্রুত চিকিৎসা সহায়তা নিন।", en: "A possible emergency warning sign was reported. Seek prompt medical care." },
      action: def?.action ?? { bn: "নিকটস্থ জরুরি বিভাগে যান বা জরুরি নম্বরে কল করুন।", en: "Go to the nearest emergency department or call the emergency number." },
    });
  };
  for (const a of cfg.safety_alerts) if (hit(a.trigger.field_any ?? [], a.trigger.equals, a.trigger.contains_any)) add(a.id, a.severity, a.id);
  for (const r of cfg.red_flag_rules) if (hit(r.fields, r.equals, r.contains_any)) add(r.alert_id, r.severity, r.id, r.action);
  return [...out.values()].sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9));
}
export const unackedAlerts = (alerts: ActiveAlert[], st: State) => alerts.filter((a) => a.ack_required && !st.meta.ack?.[a.id]);

// ---------- consent / completion ----------
export function consentBlocked(cfg: Config, st: State): boolean {
  for (const s of cfg.sections) for (const q of s.questions) if (q.enabled !== false && q.if_no === "stop_and_explain_no_submission" && st.answers.global?.[q.id] === "no") return true;
  return false;
}
export function missingRequired(cfg: Config, st: State, steps?: Step[]) {
  return qSteps(steps ?? buildFlow(cfg, st)).filter((s) => s.q.required && !isAnswered(st, s) && !isSkipped(st, s));
}
export function minimumCompletion(cfg: Config, st: State, steps?: Step[]): { ok: boolean; missing: string[] } {
  const flow = qSteps(steps ?? buildFlow(cfg, st));
  const req = cfg.defaults?.minimum_completion_for_review?.required_questions ?? [];
  const missing = req.filter((id: string) => { const m = flow.filter((s) => s.q.id === id); return m.length > 0 && !m.some((s) => isAnswered(st, s)); });
  return { ok: missing.length === 0 && !consentBlocked(cfg, st), missing };
}

// ---------- formatting / case sheet ----------
export function fmtAnswer(cfg: Config, q: Q, v: any, other: unknown, lang: Lang): string {
  if (isEmptyValue(v)) return "";
  const lab = (val: string) => {
    if (val === SKIP_VALUE) return tr(cfg.defaults?.prefer_not_to_answer_option?.label, lang);
    const o = effectiveOptions(cfg, q).find((x) => x.value === val);
    return o ? tr(o.label, lang) + (o.requires_text && other ? `: ${other}` : "") : String(val);
  };
  switch (q.type) {
    case "yes_no": return v === "yes" ? ui(cfg, "yes", lang) : v === "no" ? ui(cfg, "no", lang) : lab(String(v));
    case "single_choice": return lab(String(v));
    case "multiple_choice": case "body_location": return (Array.isArray(v) ? v : [v]).map((x) => lab(String(x))).join(", ");
    case "duration": return `${v.value} ${ui(cfg, v.unit ?? "days", lang)}`;
    case "height_weight": return [v.height_cm && `${v.height_cm} cm`, v.weight_kg && `${v.weight_kg} kg`].filter(Boolean).join(" · ");
    case "file_upload": return (Array.isArray(v) ? v : []).map((f: any) => f.name).join(", ");
    case "scale": return `${v}/${q.max ?? 10}`;
    default: return String(v);
  }
}
export type Row = { code: string; scope: string; prompt: string; text: string; skipped?: boolean; files?: { path: string; name: string }[]; safety?: boolean };
export type Sheet = {
  patient: Row[];
  complaints: { id: string; index: number; category: string; ownWords: string; rows: Row[]; modules: { id: string; rows: Row[] }[] }[];
  history: { id: string; title: string; rows: Row[] }[];
  alerts: ActiveAlert[]; missing: { prompt: string; section: string }[]; consent: boolean;
};
export function buildSheet(cfg: Config, st: State, lang: Lang): Sheet {
  const steps = buildFlow(cfg, st), flow = qSteps(steps);
  const mk = (s: Extract<Step, { kind: "q" }>): Row | null => {
    const v = st.answers[s.scope]?.[s.q.id];
    if (isSkipped(st, s)) return { code: s.q.id, scope: s.scope, prompt: tr(s.q.prompt, lang), text: tr(cfg.defaults?.prefer_not_to_answer_option?.label, lang), skipped: true };
    if (!isAnswered(st, s)) return null;
    return { code: s.q.id, scope: s.scope, prompt: tr(s.q.prompt, lang), text: fmtAnswer(cfg, s.q, v, st.answers[s.scope]?.[s.q.id + OTHER], lang), files: s.q.type === "file_upload" ? v : undefined, safety: !!s.q.safety_priority };
  };
  const complaintSec = cfg.engine.complaint_section;
  const rowsOf = (list: typeof flow) => list.map(mk).filter(Boolean) as Row[];
  const complaints = st.complaints.map((cp, index) => {
    const mine = flow.filter((s) => s.scope === cp.id);
    const main = mine.filter((s) => !s.module);
    const catQ = cfg.sections.find((s) => s.id === complaintSec)?.questions.find((q) => q.id === "c_category");
    const cl = catQ?.options?.find((o) => o.value === st.answers[cp.id]?.c_category)?.label;
    const mods = [...new Set(mine.filter((s) => s.module).map((s) => s.module!))].map((m) => ({ id: m, rows: rowsOf(mine.filter((s) => s.module === m)) }));
    return {
      id: cp.id, index, category: tr(cl, lang), ownWords: String(st.answers[cp.id]?.c_own_words ?? ""),
      rows: rowsOf(main.filter((s) => s.q.id !== "c_own_words" && s.q.id !== "c_category")), modules: mods.filter((m) => m.rows.length),
    };
  });
  const globalSteps = flow.filter((s) => s.scope === "global");
  const patient = rowsOf(globalSteps.filter((s) => s.section === "patient_information"));
  const secIds = [...new Set(globalSteps.map((s) => s.section))].filter((x) => x !== "patient_information");
  const history = secIds.map((id) => ({
    id, title: id.startsWith("module:") ? id.slice(7) : tr(cfg.sections.find((s) => s.id === id)?.title, lang) || id,
    rows: rowsOf(globalSteps.filter((s) => s.section === id)),
  })).filter((h) => h.rows.length);
  return {
    patient, complaints, history, alerts: computeAlerts(cfg, st, steps), consent: !consentBlocked(cfg, st),
    missing: missingRequired(cfg, st, steps).map((s) => ({ prompt: tr(s.q.prompt, lang), section: sectionTitle(cfg, st, s.section, lang) })),
  };
}

// ---------- sanitising untrusted state (server) ----------
const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^\d{2}:\d{2}$/, DT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function patientQuestions(cfg: Config): Map<string, Q> {
  const m = new Map<string, Q>();
  for (const s of cfg.sections) for (const q of s.questions) m.set(q.id, q);
  for (const c of Object.values(cfg.complaint_question_modules)) for (const q of c.questions) m.set(q.id, q);
  return m;
}
const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
export function cleanValue(cfg: Config, q: Q, v: any): any {
  switch (q.type) {
    case "short_text": return str(v, 500);
    case "long_text": return str(v, 5000);
    case "number": case "scale": { if (v === "" || v === null || v === undefined) return ""; const n = Number(v); return Number.isFinite(n) ? n : ""; }
    case "date": return typeof v === "string" && DATE.test(v) ? v : "";
    case "time": return typeof v === "string" && TIME.test(v) ? v : "";
    case "date_time": return typeof v === "string" && DT.test(v) ? v : "";
    case "yes_no": return v === "yes" || v === "no" ? v : "";
    case "single_choice": { const ok = effectiveOptions(cfg, q).map((o) => o.value).concat(SKIP_VALUE); return ok.includes(v) ? v : ""; }
    case "multiple_choice": case "body_location": { const ok = effectiveOptions(cfg, q).map((o) => o.value).concat(SKIP_VALUE); return Array.isArray(v) ? [...new Set(v.filter((x) => ok.includes(x)))].slice(0, 50) : []; }
    case "duration": return v && typeof v === "object" ? { value: Number.isFinite(Number(v.value)) && v.value !== "" ? Number(v.value) : "", unit: ["hours", "days", "weeks", "months", "years"].includes(v.unit) ? v.unit : "days" } : "";
    case "height_weight": { const f = (x: any) => (x === "" || x === undefined || x === null || !Number.isFinite(Number(x)) ? "" : Number(x)); return v && typeof v === "object" ? { height_cm: f(v.height_cm), weight_kg: f(v.weight_kg) } : ""; }
    case "file_upload": return Array.isArray(v) ? v.slice(0, 10).filter((f) => f && typeof f.path === "string").map((f) => ({ path: str(f.path, 300), name: str(f.name, 200), size: Number(f.size) || 0, type: str(f.type, 60) })) : [];
    default: return str(v, 5000);
  }
}
export function sanitizeState(cfg: Config, raw: any): State {
  const qs = patientQuestions(cfg);
  const lang: Lang = raw?.lang === "en" ? "en" : "bn";
  const complaints: Complaint[] = (Array.isArray(raw?.complaints) ? raw.complaints : []).filter((c: any) => c && UUID.test(String(c.id))).slice(0, 12)
    .map((c: any, i: number) => ({ id: String(c.id).toLowerCase(), position: i, category: typeof c.category === "string" ? c.category.slice(0, 80) : null }));
  if (!complaints.length) complaints.push(newComplaint(0));
  const answers: State["answers"] = { global: {} };
  for (const [scope, obj] of Object.entries<any>(raw?.answers ?? {})) {
    const sc = scope.toLowerCase();
    if (sc !== "global" && !complaints.some((c) => c.id === sc)) continue;
    answers[sc] = {};
    for (const [code, v] of Object.entries<any>(obj ?? {})) {
      const base = code.endsWith(OTHER) ? code.slice(0, -OTHER.length) : code;
      const q = qs.get(base);
      if (!q) continue;
      const cv = code.endsWith(OTHER) ? str(v, 500) : cleanValue(cfg, q, v);
      if (!isEmptyValue(cv)) answers[sc][code] = cv;
    }
  }
  for (const c of complaints) { const k = answers[c.id]?.c_category; c.category = typeof k === "string" ? k : c.category; }
  const skipped: Record<string, boolean> = {};
  for (const [k, v] of Object.entries<any>(raw?.meta?.skipped ?? {})) if (v === true && k.length < 130) skipped[k] = true;
  const ack: NonNullable<Meta["ack"]> = {};
  for (const [k, v] of Object.entries<any>(raw?.meta?.ack ?? {})) if (v && typeof v.at === "string") ack[k.slice(0, 60)] = { at: v.at.slice(0, 40), source: str(v.source, 20) || "patient" };
  return { answers, complaints, meta: { step: str(raw?.meta?.step, 130) || undefined, ack, skipped, override: raw?.meta?.override === "emergency_alert" ? "emergency_alert" : undefined, started_at: str(raw?.meta?.started_at, 40) || undefined }, lang };
}

// ---------- configuration integrity ----------
export type Issue = { level: "error" | "warn"; msg: string };
export function validateConfig(cfg: Config): Issue[] {
  const out: Issue[] = [];
  const types = new Set<string>(cfg.answer_types ?? []);
  const ids = new Map<string, string>();
  const containers: [string, Container][] = [
    ...cfg.sections.map((s) => [`section ${s.id}`, s] as [string, Container]),
    ...Object.entries(cfg.complaint_question_modules).map(([k, m]) => [`module ${k}`, m] as [string, Container]),
    ...cfg.clinician_only.sections.map((s) => [`clinician ${s.id}`, s] as [string, Container]),
  ];
  for (const [where, c] of containers) {
    const local = new Set(c.questions.map((q) => q.id));
    for (const q of c.questions) {
      if (!q.id || !/^[A-Za-z0-9_\-]+$/.test(q.id)) out.push({ level: "error", msg: `${where}: invalid question id "${q.id}"` });
      if (ids.has(q.id)) out.push({ level: "error", msg: `Duplicate question id "${q.id}" (${ids.get(q.id)} and ${where})` }); else ids.set(q.id, where);
      if (types.size && !types.has(q.type)) out.push({ level: "error", msg: `${where}/${q.id}: unknown type "${q.type}"` });
      if (!q.prompt?.bn?.trim() || !q.prompt?.en?.trim()) out.push({ level: "error", msg: `${where}/${q.id}: Bengali and English prompts are required` });
      for (const f of q.follow_up_if_yes ?? []) if (!local.has(f)) out.push({ level: "error", msg: `${where}/${q.id}: follow_up_if_yes "${f}" not found in the same group` });
      if (q.options) { const seen = new Set<string>(); for (const o of q.options) { if (!o.value || seen.has(o.value)) out.push({ level: "error", msg: `${where}/${q.id}: duplicate or empty option value "${o.value}"` }); seen.add(o.value); if (!o.label?.bn || !o.label?.en) out.push({ level: "error", msg: `${where}/${q.id}: option "${o.value}" needs bn and en labels` }); } }
      if ((q.type === "single_choice" || q.type === "multiple_choice") && !(q.options?.length)) out.push({ level: "error", msg: `${where}/${q.id}: choice question needs options` });
    }
  }
  const fieldsIn = (c: Cond | undefined, acc: string[] = []): string[] => { if (!c) return acc; if (c.field) acc.push(c.field); [...(c.all ?? []), ...(c.any ?? [])].forEach((x) => fieldsIn(x, acc)); if (c.not) fieldsIn(c.not, acc); return acc; };
  for (const [where, c] of containers) for (const q of c.questions) for (const f of fieldsIn(q.display_when)) if (!ids.has(f)) out.push({ level: "warn", msg: `${where}/${q.id}: condition refers to unknown question "${f}"` });
  for (const a of cfg.safety_alerts) for (const f of a.trigger.field_any ?? []) if (!ids.has(f)) out.push({ level: "warn", msg: `Alert ${a.id}: trigger field "${f}" is not a question` });
  for (const r of cfg.red_flag_rules) { for (const f of r.fields) if (!ids.has(f)) out.push({ level: "warn", msg: `Red-flag ${r.id}: field "${f}" is not a question` }); if (!cfg.safety_alerts.some((a) => a.id === r.alert_id)) out.push({ level: "warn", msg: `Red-flag ${r.id}: alert "${r.alert_id}" not defined` }); }
  for (const [c, mods] of Object.entries(cfg.engine.category_modules)) for (const m of mods) if (!cfg.complaint_question_modules[m]) out.push({ level: "error", msg: `engine.category_modules["${c}"] refers to missing module "${m}"` });
  for (const id of cfg.engine.section_order) if (!cfg.sections.some((s) => s.id === id)) out.push({ level: "error", msg: `engine.section_order refers to missing section "${id}"` });
  if (!cfg.sections.some((s) => s.id === cfg.engine.complaint_section)) out.push({ level: "error", msg: "engine.complaint_section does not exist" });
  const catQ = cfg.sections.find((s) => s.id === cfg.engine.complaint_section)?.questions.find((q) => q.id === "c_category");
  for (const o of catQ?.options ?? []) if (o.value !== "other" && !cfg.engine.category_modules[o.value]) out.push({ level: "warn", msg: `Complaint category "${o.value}" has no module mapping` });
  if (cfg.defaults?.ai_diagnosis_enabled || cfg.defaults?.ai_prescribing_enabled) out.push({ level: "error", msg: "AI diagnosis/prescribing must stay disabled" });
  return out;
}

export function findGroup(cfg: Config, key: string): Container | undefined {
  const [k, ...rest] = key.split("."), id = rest.join(".");
  if (k === "sec") return cfg.sections.find((x) => x.id === id);
  if (k === "mod") return cfg.complaint_question_modules[id];
  if (k === "co") return cfg.clinician_only.sections.find((x) => x.id === id);
}
