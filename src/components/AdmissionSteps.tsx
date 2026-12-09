import { Check } from "lucide-react";
export default function AdmissionSteps({ current, bn, rejected }: { current: 1 | 2 | 3 | 4; bn: boolean; rejected?: boolean }) {
  const labels = bn ? ["আবেদন ফর্ম পূরণ", "ফি জমা ও ট্রানজেকশন আইডি", "অ্যাডমিন যাচাই", "ভর্তি সম্পন্ন"] : ["Application form", "Payment & transaction ID", "Verification", "Enrolled"];
  return (
    <ol className="mb-6 grid grid-cols-4 gap-1.5 sm:gap-3" aria-label={bn ? "ভর্তির ধাপ" : "Admission steps"}>
      {labels.map((l, i) => {
        const n = i + 1, done = n < current || current === 4 && n === 4, active = n === current && current !== 4, bad = rejected && n >= current && n > 1;
        return (
          <li key={n} aria-current={active ? "step" : undefined} className="flex flex-col items-center gap-1.5 text-center">
            <span className={`grid h-8 w-8 place-items-center rounded-full text-sm font-bold transition ${bad ? "bg-red-100 text-red-600" : done ? "bg-emerald-600 text-white" : active ? "bg-teal-600 text-white ring-4 ring-teal-200 dark:ring-teal-900" : "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300"}`}>{done ? <Check size={16} /> : n}</span>
            <span className={`text-[11px] leading-tight sm:text-xs ${active ? "font-bold text-teal-700 dark:text-teal-300" : done ? "font-semibold text-emerald-700 dark:text-emerald-400" : "text-slate-500"}`}>{l}</span>
          </li>);
      })}
    </ol>);
}
