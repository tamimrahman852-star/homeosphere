// @ts-nocheck
// Regression: typing must not remount inputs (that closes the phone keyboard after every letter).
import Module from "module";
const orig = (Module as any)._load;
(Module as any)._load = function (req: string, ...a: any[]) { if (req === "next/navigation") return { useRouter: () => ({ push() {}, refresh() {} }) }; return orig.call(this, req, ...a); };
(async () => {
  const { JSDOM } = await import("jsdom");
  const dom = new JSDOM("<!doctype html><body><div id=root></div></body>", { pretendToBeVisual: true, url: "http://localhost/" });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, localStorage: dom.window.localStorage, Event: dom.window.Event });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const React = (await import("react")).default; (globalThis as any).React = React;
  const { createRoot } = await import("react-dom/client");
  const { act } = React as any;
  const { default: ApplyForm } = await import("../src/components/ApplyForm");
  const { default: PaymentForm } = await import("../src/components/PaymentForm");
  let fails = 0; const check = (c: boolean, m: string) => { console.log(c ? "ok:" : "FAIL:", m); if (!c) fails++; };
  const type = async (el: HTMLInputElement, text: string) => {
    const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")!.set!;
    for (let i = 1; i <= text.length; i++) { await act(async () => { set.call(el, text.slice(0, i)); el.dispatchEvent(new dom.window.Event("input", { bubbles: true })); }); }
  };
  const root = createRoot(document.getElementById("root")!);
  const fields = [{ field_key: "batch", label_bn: "ব্যাচ", label_en: "Batch", type: "text", required: false, options: [] }];
  await act(async () => { root.render(React.createElement(ApplyForm as any, { action: async () => ({}), courseId: "c", def: {}, fields, bn: false, draftKey: "t" })); });
  const q = (sel: string) => document.querySelector(sel) as HTMLInputElement;
  const inputs = [...document.querySelectorAll("input[type=text],input:not([type]),input[type=tel]")] as HTMLInputElement[];
  const first = inputs[0]; first.focus();
  await type(first, "Rahim Uddin");
  const after = ([...document.querySelectorAll("input:not([type])")] as HTMLInputElement[])[0];
  check(after === first, "name input is the SAME DOM node after typing 11 letters (no remount)");
  check(document.activeElement === first, "name input keeps focus while typing");
  check(first.value === "Rahim Uddin", "typed value is kept");
  const batch = ([...document.querySelectorAll("input")] as HTMLInputElement[]).find((i) => i.value === "" && i !== first && i.type === "text")!;
  batch.focus(); await type(batch, "Night");
  check(document.activeElement === batch && batch.isConnected, "custom course field keeps focus while typing");
  const tel = q("input[type=tel]"); tel.focus(); await type(tel, "01712345678");
  check(document.activeElement === tel && tel.isConnected && tel.value === "01712345678", "whatsapp field keeps focus while typing");
  // education row: add and type
  const addBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Add another qualification"))!;
  await act(async () => { addBtn.click(); });
  const instit = [...document.querySelectorAll("input")].filter((i) => (i as HTMLInputElement).minLength === 2) as HTMLInputElement[];
  const inst = instit[instit.length - 1]; inst.focus(); await type(inst, "Dhaka College");
  check(document.activeElement === inst && inst.isConnected, "education row input keeps focus while typing");
  await act(async () => { root.render(React.createElement(PaymentForm as any, { invoice: "i", amount: 500, methods: [{ id: "bkash", label: "bKash", number: "017", color: "#e2136e", mobile: true }], instructions: "", bn: false, action: async () => ({}) })); });
  await act(async () => { ([...document.querySelectorAll("button")].find((b) => b.textContent?.includes("bKash")) as HTMLElement).click(); });
  const txn = document.querySelector("input.uppercase") as HTMLInputElement; txn.focus(); await type(txn, "8N7A6D5EE7");
  check(document.activeElement === txn && txn.isConnected && txn.value === "8N7A6D5EE7", "payment TrxID input keeps focus while typing");
  process.exit(fails ? 1 : 0);
})();
