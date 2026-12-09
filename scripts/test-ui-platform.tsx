// Smoke test: server-render the new chat and course-application UI.
(async () => {
  const React = (await import("react")).default; (globalThis as any).React = React;
  const { renderToString } = await import("react-dom/server");
  const { default: CaseChat } = await import("../src/components/CaseChat");
  const { default: ApplyForm } = await import("../src/components/ApplyForm");
  let fails = 0; const check = (c: boolean, m: string) => { console.log(c ? "ok:" : "FAIL:", m); if (!c) fails++; };
  const msgs = [{ id: "1", author_id: "me", author_role: "patient", body: "hello doctor", created_at: new Date().toISOString() }, { id: "2", author_id: "dr", author_role: "doctor", body: "tell me more", created_at: new Date().toISOString() }];
  let h = renderToString(React.createElement(CaseChat as any, { caseId: "c", meId: "me", myRole: "patient", otherName: "Dr X", initial: msgs, bn: false }));
  check(h.includes("hello doctor") && h.includes("tell me more") && h.includes("Dr X"), "chat renders both sides of the conversation");
  check(h.includes("Type a message"), "chat input rendered");
  h = renderToString(React.createElement(CaseChat as any, { caseId: "c", meId: "me", myRole: "doctor", otherName: "রোগী", initial: [], bn: true }));
  check(h.includes("কথোপকথন শুরু করুন"), "empty chat state in Bengali");
  const fields = [{ field_key: "batch", label_bn: "ব্যাচ", label_en: "Batch", type: "select", required: true, options: ["morning", "night"] }, { field_key: "why", label_bn: "কেন", label_en: "Why", type: "textarea", required: false, options: [] }];
  h = renderToString(React.createElement(ApplyForm as any, { action: () => {}, courseId: "cid", def: { name_en: "Rahim" }, fields, bn: false }));
  check(h.includes("Education information") && h.includes("Passing year") && h.includes("Rahim"), "apply form shows personal + education sections with prefill");
  check(h.includes("Batch") && h.includes("morning") && h.includes("name=\"f_batch\""), "admin-defined course questions rendered");
  h = renderToString(React.createElement(ApplyForm as any, { action: () => {}, courseId: "cid", def: { education: [{ level: "HSC / Alim", institute: "ABC", board: "", group: "", year: "2018", gpa: "" }] }, fields: [], bn: true }));
  check(h.includes("শিক্ষাগত তথ্য") && !h.includes("Course-specific"), "Bengali form without custom questions");
  process.exit(fails ? 1 : 0);
})();
