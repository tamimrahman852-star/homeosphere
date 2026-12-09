"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Loader2 } from "lucide-react";

export type Method = { id: string; label: string; number?: string; color: string; mobile: boolean };
type Result = { error?: string };

export default function PaymentForm({ invoice, amount, methods, instructions, bn, action }: { invoice: string; amount: number; methods: Method[]; instructions: string; bn: boolean; action: (fd: FormData) => Promise<Result> }) {
  const T = (b: string, e: string) => (bn ? b : e);
  const router = useRouter();
  const [m, setM] = useState<string>("");
  const [sender, setSender] = useState(""), [txn, setTxn] = useState("");
  const [err, setErr] = useState<string | null>(null), [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const cur = methods.find((x) => x.id === m);
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cur) return setErr(T("পেমেন্ট মাধ্যম নির্বাচন করুন", "Choose a payment method"));
    const snd = sender.replace(/[\s-]/g, ""), t = txn.replace(/\s/g, "");
    if (cur.mobile && !/^(\+?88)?01[3-9]\d{8}$/.test(snd)) return setErr(T("যে নম্বর থেকে টাকা পাঠিয়েছেন সেই মোবাইল নম্বর দিন (01XXXXXXXXX)", "Enter the mobile number you sent the money from (01XXXXXXXXX)"));
    if (!cur.mobile && snd.length < 4) return setErr(T("প্রেরকের অ্যাকাউন্ট/নম্বর দিন", "Enter the sender account/number"));
    if (!/^[A-Za-z0-9]{4,40}$/.test(t)) return setErr(T("ট্রানজেকশন আইডি সঠিক নয় (শুধু অক্ষর ও সংখ্যা)", "Transaction ID is not valid (letters and digits only)"));
    setErr(null);
    const fd = new FormData(); fd.set("invoice", invoice); fd.set("method", cur.id); fd.set("sender", snd); fd.set("txn", t);
    start(async () => {
      let r: Result; try { r = await action(fd); } catch { r = { error: T("নেটওয়ার্ক সমস্যা, আবার চেষ্টা করুন।", "Network problem, please try again.") }; }
      if (r?.error) return setErr(r.error);
      router.refresh();
    });
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <div><p className="mb-2 text-sm font-semibold">{T("১. পেমেন্ট মাধ্যম বেছে নিন", "1. Choose a payment method")}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup">{methods.map((x) => (
          <button type="button" key={x.id} role="radio" aria-checked={m === x.id} onClick={() => { setM(x.id); setErr(null); }}
            className={`flex items-center gap-2 rounded-xl border-2 p-3 text-left text-sm font-semibold transition ${m === x.id ? "border-teal-600 bg-teal-50 dark:bg-teal-900/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700"}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold text-white" style={{ background: x.color }}>{x.label.slice(0, 2)}</span>{x.label}</button>))}</div></div>

      {cur && (
        <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/60 p-4 text-sm dark:border-teal-800 dark:bg-teal-900/20">
          <p className="font-semibold">{T("২. টাকা পাঠান", "2. Send the money")}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 dark:bg-slate-900"><span className="muted">{T("পরিমাণ", "Amount")}</span><b className="text-xl text-teal-700 dark:text-teal-300">৳{amount}</b></div>
          {cur.number ? <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 dark:bg-slate-900"><span><span className="muted block text-xs">{cur.label} {cur.mobile ? "(Send Money)" : ""}</span><b className="text-lg tracking-wide">{cur.number}</b></span>
            <button type="button" onClick={() => copy(cur.number!)} className="btn-outline btn-sm">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? T("কপি হয়েছে", "Copied") : T("কপি", "Copy")}</button></div>
            : <p className="rounded-lg bg-amber-50 p-3 text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">{T("এই মাধ্যমের নম্বর/অ্যাকাউন্ট নিচের নির্দেশনায় দেখুন বা সাপোর্টে যোগাযোগ করুন।", "See the instructions below for this method's details, or contact support.")}</p>}
          {instructions && <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">{instructions}</p>}
        </div>)}

      <div className={`grid gap-3 sm:grid-cols-2 ${cur ? "" : "pointer-events-none opacity-50"}`}>
        <p className="text-sm font-semibold sm:col-span-2">{T("৩. পেমেন্টের তথ্য দিন", "3. Enter your payment details")}</p>
        <label className="grid gap-1 text-sm font-medium">{cur?.mobile === false ? T("প্রেরকের অ্যাকাউন্ট নম্বর *", "Sender account number *") : T("যে নম্বর থেকে পাঠিয়েছেন *", "Number you sent from *")}<input className="field" required inputMode="tel" placeholder={cur?.mobile === false ? "" : "01XXXXXXXXX"} value={sender} onChange={(e) => setSender(e.target.value)} disabled={!cur} /></label>
        <label className="grid gap-1 text-sm font-medium">{T("ট্রানজেকশন আইডি (TrxID) *", "Transaction ID (TrxID) *")}<input className="field uppercase" required placeholder="8N7A6D5EE7" autoCapitalize="characters" value={txn} onChange={(e) => setTxn(e.target.value)} disabled={!cur} /></label>
      </div>
      {err && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-800 dark:bg-red-950/30 dark:text-red-200">{err}</p>}
      <button className="btn w-full" disabled={pending || !cur}>{pending && <Loader2 size={18} className="animate-spin" />}{T("পেমেন্ট জমা দিন", "Submit payment")}</button>
      <p className="muted text-xs">{T("জমা দেওয়ার পর অ্যাডমিন/ফাইন্যান্স টিম ট্রানজেকশন যাচাই করবে। যাচাই শেষে আপনি নোটিফিকেশন পাবেন।", "After you submit, our team verifies the transaction. You will get a notification once it is verified.")}</p>
    </form>
  );
}
