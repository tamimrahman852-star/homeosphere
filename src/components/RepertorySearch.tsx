"use client";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Search, Loader2 } from "lucide-react";

type Row = [number, number, string, string]; // chapter, rubric, sub-rubric, remedies "a|b|c"
type Data = { c: string[]; r: string[]; d: Row[]; h: string[] };

let cache: Promise<Data> | null = null;
function load(): Promise<Data> {
  cache ??= fetch("/repertory/kent.v1.json")
    .then((r) => { if (!r.ok) throw new Error("load"); return r.json(); })
    .then((j) => { j.h = j.d.map((x: Row) => (j.r[x[1]] + " " + x[2]).toLowerCase()); return j as Data; })
    .catch((e) => { cache = null; throw e; });
  return cache;
}

const T = {
  bn: {
    ph1: "লক্ষণ লিখুন, যেমন: fear dark, headache morning…", ph2: "রেমেডির নাম লিখুন, যেমন: sulph, nux-v…",
    sym: "লক্ষণ", rem: "রেমেডি", all: "সব অধ্যায়", loading: "ডেটা লোড হচ্ছে…", err: "ডেটা লোড হয়নি। পেজ রিফ্রেশ করুন।",
    found: "টি ফলাফল পাওয়া গেছে", none: "কিছু পাওয়া যায়নি। ছোট বা আলাদা শব্দ দিয়ে আবার চেষ্টা করুন।", more: "আরও দেখুন", count: "রেমেডি",
    howT: "কীভাবে সার্চ করবেন",
    how: [
      "লক্ষণ মোড: এক বা একাধিক ইংরেজি শব্দ লিখুন (যেমন fear dark)। সব শব্দ যে রুব্রিকে আছে সেগুলো আসবে।",
      "সবচেয়ে মিল থাকা ফলাফল সবার আগে আসে, আর প্রথমটি নিজে থেকেই খোলা থাকে।",
      "রেমেডি মোড: সংক্ষিপ্ত নাম (যেমন sulph) লিখলে ওই রেমেডি যেসব রুব্রিকে আছে সেগুলো আসবে।",
      "অধ্যায় ফিল্টার দিয়ে Mind, Head, Stomach ইত্যাদি বেছে নেওয়া যায়।",
      "ফলাফলে ক্লিক করলে রেমেডি তালিকা খুলবে। গাঢ় সবুজ = বড় হাতের (উচ্চ গ্রেডের) রেমেডি।",
    ],
    ex: "উদাহরণ:", note: "শুধু শিক্ষামূলক রেফারেন্স। এটি রেমেডি সুপারিশ করে না।",
  },
  en: {
    ph1: "Type a symptom, e.g. fear dark, headache morning…", ph2: "Type a remedy, e.g. sulph, nux-v…",
    sym: "Symptom", rem: "Remedy", all: "All chapters", loading: "Loading data…", err: "Could not load data. Please refresh.",
    found: "results found", none: "No results. Try a shorter or different word.", more: "Show more", count: "remedies",
    howT: "How to search",
    how: [
      "Symptom mode: type one or more words (e.g. fear dark). Rubrics containing all words are shown.",
      "The closest matches come first, and the first result opens automatically.",
      "Remedy mode: type an abbreviation (e.g. sulph) to see every rubric that lists it.",
      "Use the chapter filter to narrow down to Mind, Head, Stomach and so on.",
      "Click a result to open its remedy list. Dark green = capitalised (higher grade) remedies.",
    ],
    ex: "Examples:", note: "Educational reference only. It does not recommend remedies.",
  },
};
const EXAMPLES = ["fear dark", "headache morning", "cough night", "thirst cold water"];
const PAGE = 30;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function Hl({ s, words }: { s: string; words: string[] }) {
  if (!words.length) return <>{s}</>;
  const parts = s.split(new RegExp("(" + words.map(esc).join("|") + ")", "ig"));
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-yellow-200 px-0.5 dark:bg-yellow-700/60 dark:text-white">{p}</mark> : p))}</>;
}

export default function RepertorySearch({ bn }: { bn: boolean }) {
  const t = bn ? T.bn : T.en;
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<1 | 2>(1);
  const [ch, setCh] = useState("");
  const [shown, setShown] = useState(PAGE);
  const dq = useDeferredValue(q.trim().toLowerCase());

  useEffect(() => { load().then(setData).catch(() => setErr(true)); }, []);
  useEffect(() => setShown(PAGE), [dq, mode, ch]);

  const hits = useMemo(() => {
    if (!data || dq.length < (mode === 1 ? 2 : 1)) return [] as number[];
    const { d, h, r } = data, out: [number, number][] = [];
    const w = dq.split(/\s+/).filter(Boolean);
    for (let i = 0; i < d.length; i++) {
      const x = d[i];
      if (ch !== "" && x[0] !== +ch) continue;
      if (mode === 1) {
        const hs = h[i]; let s = 0, ok = true;
        for (const k of w) { const p = hs.indexOf(k); if (p < 0) { ok = false; break; } s += p === 0 || hs[p - 1] === " " ? 2 : 1; }
        if (!ok) continue;
        if (hs.includes(dq)) s += 20;
        if (hs.startsWith(dq)) s += 20;
        if (r[x[1]].toLowerCase().startsWith(dq)) s += 10;
        out.push([s - hs.length / 200, i]);
      } else {
        const rs = x[3].split("|"); let best = -1;
        for (const g of rs) { const l = g.toLowerCase(); if (l === dq || l.startsWith(dq)) { best = (g[0] === g[0].toUpperCase() ? 5 : 0) + (l === dq ? 3 : 0); break; } }
        if (best >= 0) out.push([best, i]);
      }
    }
    out.sort((a, b) => b[0] - a[0]);
    return out.map((o) => o[1]);
  }, [data, dq, mode, ch]);

  const words = mode === 1 ? dq.split(/\s+/).filter(Boolean) : [];
  return (
    <div>
      <div className="sticky top-[var(--header-h)] z-30 -mx-4 bg-[rgb(var(--bg)/0.85)] px-4 pb-3 pt-2 backdrop-blur-xl sm:-mx-6 sm:px-6">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={mode === 1 ? t.ph1 : t.ph2} className="field !py-3 !pl-10 !text-base" />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button onClick={() => setMode(1)} className={mode === 1 ? "btn btn-sm" : "btn-outline btn-sm"}>{t.sym}</button>
          <button onClick={() => setMode(2)} className={mode === 2 ? "btn btn-sm" : "btn-outline btn-sm"}>{t.rem}</button>
          <select value={ch} onChange={(e) => setCh(e.target.value)} className="field !w-auto !min-h-[36px] !py-1 !text-xs">
            <option value="">{t.all}</option>
            {data?.c.map((c, i) => <option key={c} value={i}>{c}</option>)}
          </select>
          {!data && !err && <span className="muted flex items-center gap-1 text-xs"><Loader2 size={14} className="animate-spin" />{t.loading}</span>}
        </div>
      </div>

      {err && <p className="mt-4 text-sm text-red-600">{t.err}</p>}

      {!dq && (
        <div className="card mt-3 text-sm">
          <b>{t.howT}</b>
          <ul className="mt-2 list-disc space-y-1 pl-5 muted">{t.how.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="mt-3 flex flex-wrap items-center gap-2"><span className="muted">{t.ex}</span>{EXAMPLES.map((e) => <button key={e} onClick={() => { setMode(1); setQ(e); }} className="badge">{e}</button>)}</p>
        </div>
      )}

      {dq && data && <p className="muted my-3 text-sm">{hits.length ? `${hits.length.toLocaleString()} ${t.found}` : t.none}</p>}

      <div className="space-y-2">
        {data && hits.slice(0, shown).map((i, n) => {
          const x = data.d[i], rem = x[3] ? x[3].split("|") : [];
          return (
            <details key={i + ":" + dq + mode} open={n === 0} className="card group !p-0">
              <summary className="cursor-pointer list-none p-3 [&::-webkit-details-marker]:hidden">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold tracking-wider text-teal-700 dark:text-teal-300">{data.c[x[0]]}</div>
                    <div className="font-semibold"><Hl s={data.r[x[1]]} words={words} /></div>
                    {x[2] && <div className="muted text-sm">› <Hl s={x[2]} words={words} /></div>}
                  </div>
                  <span className="badge shrink-0">{rem.length} {t.count}</span>
                </div>
              </summary>
              <div className="flex flex-wrap gap-1.5 border-t border-slate-100 p-3 dark:border-slate-800">
                {rem.map((r, k) => {
                  const hi = r[0] === r[0].toUpperCase(), hit = mode === 2 && r.toLowerCase().startsWith(dq);
                  return <span key={k} className={`rounded-full border px-2.5 py-0.5 text-sm ${hi ? "border-teal-700 bg-teal-700 font-bold text-white" : "border-slate-300 dark:border-slate-700"} ${hit ? "ring-2 ring-yellow-400" : ""}`}>{r}</span>;
                })}
              </div>
            </details>
          );
        })}
      </div>
      {hits.length > shown && <button onClick={() => setShown(shown + PAGE)} className="btn-outline mx-auto mt-4 flex">{t.more}</button>}
      <p className="muted mt-6 text-xs">{t.note}</p>
    </div>
  );
}
