// Smoke test: server-render the questionnaire UI with the real JSON in several states (no crashes, key text present).
import Module from "module";
const orig = (Module as any)._load;
(Module as any)._load = function (req: string, ...a: any[]) {
  if (req === "next/navigation") return { useRouter: () => ({ push() {} }) };
  if (req.endsWith("app/cases/actions") || req === "@/app/cases/actions") return { submitCase: async () => ({ ok: true }) };
  return orig.call(this, req, ...a);
};
(async () => {
  const React = (await import("react")).default;
  (globalThis as any).React = React;
  const { renderToString } = await import("react-dom/server");
  const E = await import("../src/lib/caseEngine");
  const cfgRaw = (await import("../src/config/case-taking.default.json")).default;
  const { default: CaseEngine } = await import("../src/components/CaseEngine");
  const cfg = E.normalizeConfig(cfgRaw);
  let fails = 0;
  const check = (c: boolean, m: string) => { console.log(c ? "ok:" : "FAIL:", m); if (!c) fails++; };
  const render = (st: any, mode: "patient" | "doctor" = "patient") => renderToString(React.createElement(CaseEngine, { config: cfg, caseId: "c", userId: "u", initial: st, serverUpdatedAt: null, mode }));
  // 1 fresh case, Bengali: consent question shows
  let st = E.newState("bn"); let html = render(st);
  check(html.includes("আপনার দেওয়া তথ্য") && html.includes("হ্যাঁ"), "fresh case renders first (consent) question in Bengali");
  check(html.includes("বিভাগ") || html.includes("সম্মতি ও গোপনীয়তা"), "section navigation rendered");
  // 2 English
  st = E.newState("en"); html = render(st); check(html.includes("Do you consent"), "English prompt rendered");
  // 3 saved step: a choice question with Other appended
  st.meta.step = `${st.complaints[0].id}|c_start`; st.answers[st.complaints[0].id] = { c_category: "digestive", c_start: "other" };
  html = render(st); check(html.includes("Other") && html.includes("Please describe"), "Other option + required text box shown");
  // 4 alert banner
  st.answers[st.complaints[0].id] = { c_category: "cardiovascular", cv_chest: "yes" }; st.complaints[0].category = "cardiovascular";
  html = render(st); check(html.includes("Safety alert") && html.includes("999"), "emergency alert banner with emergency number");
  check(html.includes("Send to doctor now"), "emergency fast-send button offered");
  // 5 review step + missing info
  st.meta.step = "review"; html = render(st); check(html.includes("Review and submit") && html.includes("Missing information"), "review step lists missing information");
  // 6 doctor edit mode
  html = render(E.newState("en"), "doctor"); check(html.includes("Clinician edit mode"), "doctor edit mode banner");
  // 7 every question type renders without crash
  const types = new Set<string>(); let n = 0;
  for (const q of [...cfg.sections.flatMap((s) => s.questions), ...Object.values(cfg.complaint_question_modules).flatMap((m) => m.questions)]) {
    const s2 = E.newState("en"); Object.assign(s2.answers.global, { consent_001: "yes", p_age: 10, p_sex: "female", rh_consent: "yes", gh_fainting: "yes", emh_self_harm: "yes" });
    const cid = s2.complaints[0].id; s2.answers[cid] = { c_category: "digestive", hn_dizziness: "yes", dg_diarrhea: "yes", ms_stiffness: "yes" };
    const step = E.buildFlow(cfg, s2).find((x: any) => x.kind === "q" && x.q.id === q.id); if (!step) continue;
    s2.meta.step = step.key; render(s2); types.add(q.type); n++;
  }
  console.log("rendered", n, "question screens; types:", [...types].join(","));
  check(types.size >= 10, "all 10 input types in the JSON render");
  process.exit(fails ? 1 : 0);
})();
