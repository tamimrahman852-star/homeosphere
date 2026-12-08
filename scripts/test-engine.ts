import cfgRaw from "../src/config/case-taking.default.json";
import * as E from "../src/lib/caseEngine";
let pass = 0, fail = 0;
const ok = (c: any, m: string) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const cfg = E.normalizeConfig(cfgRaw);

// 1. every question processed + config integrity
const all = [...cfg.sections.flatMap((s) => s.questions), ...Object.values(cfg.complaint_question_modules).flatMap((m) => m.questions), ...cfg.clinician_only.sections.flatMap((s) => s.questions)];
console.log("questions in JSON:", all.length, "types:", [...new Set(all.map((q) => q.type))].join(","));
const issues = E.validateConfig(cfg);
ok(!issues.some((i) => i.level === "error"), "no blocking config errors: " + JSON.stringify(issues.filter((i) => i.level === "error")));
console.log("warnings:", issues.filter((i) => i.level === "warn").map((i) => i.msg));

// 2. every patient-facing question reachable by some answer path: force-answer everything
const st = E.newState("en");
const c1 = st.complaints[0].id;
const g = st.answers.global;
g.consent_001 = "yes"; g.consent_002 = "yes"; g.p_name = "Test"; g.p_age = 10; g.p_sex = "female"; g.p_respondent = "guardian";
g.rh_consent = "yes";
let flow = E.qSteps(E.buildFlow(cfg, st));
ok(flow.some((s) => s.q.id === "p_guardian_name"), "age<18 shows guardian name");
ok(!flow.some((s) => s.q.id === "p_falls_function"), "age<65 hides falls");
ok(flow.some((s) => s.q.id === "rh_period"), "female >=10 shows reproductive");
g.p_age = 70; flow = E.qSteps(E.buildFlow(cfg, st));
ok(!flow.some((s) => s.q.id === "p_guardian_name") && flow.some((s) => s.q.id === "p_falls_function"), "age 70 recalculates branches");
ok(flow.some((s) => s.q.id === "gf_" || s.module === "geriatric_function"), "geriatric module for 65+");
g.p_age = 30; g.p_sex = "male"; flow = E.qSteps(E.buildFlow(cfg, st));
ok(!flow.some((s) => s.q.id === "rh_consent"), "male hides reproductive section");
g.p_sex = "female";

// 3. complaint modules: each category maps and shows its module questions
const catOpts = cfg.sections.find((s) => s.id === "main_complaints")!.questions.find((q) => q.id === "c_category")!.options!.map((o) => o.value);
for (const c of catOpts) {
  st.answers[c1] = { c_category: c }; st.complaints[0].category = c; g.p_age = c === "child_health" ? 10 : 30;
  const f = E.qSteps(E.buildFlow(cfg, st));
  const mods = cfg.engine.category_modules[c] ?? [];
  const exp = mods.flatMap((m) => cfg.complaint_question_modules[m].questions.filter((q) => !q.display_when && !(cfg.complaint_question_modules[m].questions.some((p) => p.follow_up_if_yes?.includes(q.id)))).map((q) => q.id));
  ok(exp.every((id) => f.some((s) => s.q.id === id && s.scope === c1)), `category ${c}: all module questions present`);
}
g.p_age = 30;
// 4. follow-ups
st.answers[c1] = { c_category: "digestive", c_previous_episode: "no" };
ok(!E.qSteps(E.buildFlow(cfg, st)).some((s) => s.q.id === "c_previous_details"), "follow-up hidden on no");
st.answers[c1].c_previous_episode = "yes";
let f = E.qSteps(E.buildFlow(cfg, st)); const i = f.findIndex((s) => s.q.id === "c_previous_episode");
ok(f[i + 1].q.id === "c_previous_details", "follow-up placed right after parent");
st.answers[c1].dg_diarrhea = "yes";
ok(E.qSteps(E.buildFlow(cfg, st)).some((s) => s.q.id === "dg_diarrhea_frequency"), "module display_when works");
// 5. hidden answers preserved when branch deactivates (not deleted)
st.answers[c1].c_previous_details = "kept"; st.answers[c1].c_previous_episode = "no";
ok(st.answers[c1].c_previous_details === "kept" && !E.qSteps(E.buildFlow(cfg, st)).some((s) => s.q.id === "c_previous_details"), "inactive branch answer preserved but excluded");
const sheet0 = E.buildSheet(cfg, st, "en");
ok(!JSON.stringify(sheet0).includes("kept"), "inactive answers excluded from case sheet");
// 6. multiple complaints
const c2 = E.newComplaint(1); st.complaints.push(c2); st.answers[c2.id] = { c_category: "skin" }; c2.category = "skin";
f = E.qSteps(E.buildFlow(cfg, st));
ok(f.some((s) => s.scope === c2.id && s.q.id === "sk_fever" || s.scope === c2.id && s.module === "skin"), "second complaint has own flow");
ok(E.buildFlow(cfg, st).filter((s) => s.kind === "more").length === 1, "single add-complaint prompt at the end");
ok(f.filter((s) => s.q.id === "c_start").length === 2, "complaint interview repeated per complaint");
ok(f.filter((s) => s.q.id === "mh_conditions").length === 1, "general history asked once");
// 7. Other option
const q = cfg.sections.find((s) => s.id === "main_complaints")!.questions.find((q) => q.id === "c_start")!;
ok(E.effectiveOptions(cfg, q).some((o) => o.value === "other" && o.requires_text), "Other appended to choice w/o other");
const stepStart = f.find((s) => s.q.id === "c_start" && s.scope === c1)!;
st.answers[c1].c_start = "other";
ok(E.validateStep(cfg, st, stepStart, "en") !== null, "Other needs text");
st.answers[c1].c_start__other = "since monsoon"; ok(E.validateStep(cfg, st, stepStart, "en") === null, "Other with text valid");
const yn = all.find((q) => q.type === "yes_no")!; ok(E.effectiveOptions(cfg, yn).length === 0, "yes/no has no Other");
// 8. validation
const age = f.find((s) => s.q.id === "p_age")!; g.p_age = 200; ok(!!E.validateStep(cfg, st, age, "bn"), "age range"); g.p_age = 30;
// 9. alerts
for (const a of cfg.safety_alerts) { ok(!!a.message.bn && !!a.message.en && !!a.action.bn, "alert bilingual " + a.id); }
st.answers[c1] = { c_category: "cardiovascular", cv_chest: "yes" }; st.complaints[0].category = "cardiovascular";
let al = E.computeAlerts(cfg, st); ok(al.some((a) => a.id === "SA_CHEST"), "chest pain alert"); ok(E.unackedAlerts(al, st).length >= 1, "needs ack");
st.meta.ack = { SA_CHEST: { at: "x", source: "patient" } }; ok(!E.unackedAlerts(al, st).some((a) => a.id === "SA_CHEST"), "ack stored");
// every alert is triggerable through some real question
let triggerable = 0;
for (const a of cfg.safety_alerts) {
  const fields = a.trigger.field_any!; const found = fields.filter((fid) => all.some((q) => q.id === fid));
  if (found.length) triggerable++; else console.log("alert w/o live question:", a.id, fields);
}
console.log("alerts triggerable:", triggerable, "/", cfg.safety_alerts.length);
// 10. consent stop
g.consent_001 = "no"; ok(E.consentBlocked(cfg, st), "consent no blocks"); g.consent_001 = "yes";
// 11. sanitize round-trip + junk
const clean = E.sanitizeState(cfg, { lang: "en", complaints: st.complaints, answers: { ...st.answers, evil: { x: 1 }, global: { ...g, hacked: "x", p_name: "A".repeat(9999), p_sex: "zzz" } }, meta: {} });
ok(!("hacked" in clean.answers.global) && clean.answers.global.p_name.length === 500 && !("p_sex" in clean.answers.global), "sanitize drops junk");
ok(!("evil" in clean.answers), "sanitize drops unknown scopes");
// 12. min completion + sheet
const mc = E.minimumCompletion(cfg, st); console.log("min completion missing:", mc.missing);
const sh = E.buildSheet(cfg, st, "bn"); ok(sh.complaints.length === 2 && sh.alerts.length > 0, "sheet has complaints + alerts"); ok(sh.patient.length > 0, "sheet patient info");
// 13. all patient questions are reachable when everything is answered "yes"/first option
const ref = new Set<string>();
for (const catv of catOpts) for (const sx of ["male", "female"]) for (const age2 of [3, 30, 70]) {
  const s2 = E.newState("bn"); const cid = s2.complaints[0].id;
  Object.assign(s2.answers.global, { consent_001: "yes", p_age: age2, p_sex: sx, rh_consent: "yes", gh_fainting: "yes", emh_self_harm: "yes" });
  s2.answers[cid] = { c_category: catv, hn_dizziness: "yes", dg_diarrhea: "yes", ms_stiffness: "yes", c_previous_episode: "yes" };
  // answer every follow-up parent yes
  for (const q of all) if (q.follow_up_if_yes) { s2.answers.global[q.id] = "yes"; s2.answers[cid][q.id] = "yes"; }
  E.qSteps(E.buildFlow(cfg, s2)).forEach((s) => ref.add(s.q.id));
}
const patientQ = [...E.patientQuestions(cfg).keys()];
const unreachable = patientQ.filter((id) => !ref.has(id));
console.log("patient questions:", patientQ.length, "reachable:", ref.size, "unreachable:", unreachable);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
