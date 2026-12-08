"use client";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Search, Loader2, X } from "lucide-react";

type Pair = [string, string]; // English, Bangla ("" if not translated)
type Row = [number, number, string, string, string]; // chapter, rubric, sub en, sub bn, remedies "a|b|c"
type Data = { c: Pair[]; r: Pair[]; d: Row[]; link: Record<string, string>; h: string[] };
type Entry = { remedy: string; common_name: string; overview: string; sections: Record<string, string> };
type MM = Record<string, Entry>;

const KENT_URL = "/repertory/kent-bn.v1.json";
const MM_URL = "/repertory/mm.v1.json";
const MM_BN_URL = ""; // set to e.g. "/repertory/mm-bn.v1.json" once the Bangla Materia Medica is added (same keys as mm.v1.json)

const cache: Record<string, Promise<any>> = {};
function get<T>(url: string, prep?: (j: any) => void): Promise<T> {
  cache[url] ??= fetch(url)
    .then((r) => { if (!r.ok) throw new Error("load"); return r.json(); })
    .then((j) => { prep?.(j); return j; })
    .catch((e) => { delete cache[url]; throw e; });
  return cache[url];
}
const norm = (s: string) => s.normalize("NFC").toLowerCase();
const key = (abbr: string) => norm(abbr).replace(/\.+$/, "");
const loadKent = () => get<Data>(KENT_URL, (j: Data) => {
  j.h = j.d.map((x) => norm([...j.c[x[0]], ...j.r[x[1]], x[2], x[3]].join(" ")));
});

const SEC: Record<string, string> = {
  Mind: "মন", Head: "মাথা", Eyes: "চোখ", Ears: "কান", Nose: "নাক", Face: "মুখমণ্ডল", Mouth: "মুখগহ্বর", Throat: "গলা", Stomach: "পাকস্থলী",
  Abdomen: "পেট", Rectum: "মলদ্বার", Stool: "মল", Urinary: "মূত্রতন্ত্র", Male: "পুরুষ", Female: "মহিলা", Respiratory: "শ্বাসতন্ত্র",
  Heart: "হৃৎপিণ্ড", Back: "পিঠ", "Neck And Back": "ঘাড় ও পিঠ", Extremities: "হাত-পা", Sleep: "ঘুম", Fever: "জ্বর", Skin: "ত্বক",
  Modalities: "হ্রাস-বৃদ্ধি", Relationship: "ওষুধের সম্পর্ক", Dose: "মাত্রা",
};
const PAGE = 30;

export default function RepertoryMM({ bn }: { bn: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<1 | 2>(1);
  const [ch, setCh] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<{ abbr: string; name: string } | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [mmErr, setMmErr] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const dq = useDeferredValue(norm(q.trim()));
  const L = (b: string, e: string) => (bn ? b : e);

  useEffect(() => { loadKent().then(setData).catch(() => setErr(true)); }, []);
  useEffect(() => setShown(PAGE), [dq, mode, ch]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    setEntry(null); setMmErr(false);
    dlg.current?.showModal();
    Promise.all([get<MM>(MM_URL), bn && MM_BN_URL ? get<MM>(MM_BN_URL).catch(() => null) : null])
      .then(([en, tr]) => { if (live) setEntry(tr?.[open.name] ?? en[open.name]); })
      .catch(() => { if (live) setMmErr(true); });
    return () => { live = false; };
  }, [open, bn]);

  // Remedy mode accepts an abbreviation ("sulph") or a full name ("sulphur").
  const wanted = useMemo(() => {
    const s = key(dq);
    if (!data || mode !== 2 || !s) return null;
    const byName = new Set(Object.keys(data.link).filter((a) => s.length > 2 && norm(data.link[a]).startsWith(s)));
    return (abbr: string) => { const k = key(abbr); return k.startsWith(s) || byName.has(k); };
  }, [data, dq, mode]);

  const hits = useMemo(() => {
    if (!data || dq.length < 2) return [] as number[];
    const out: [number, number][] = [];
    const words = dq.split(/\s+/);
    for (let i = 0; i < data.d.length; i++) {
      const x = data.d[i];
      if (ch !== "" && x[0] !== +ch) continue;
      if (wanted) {
        const g = x[4].split("|").find(wanted);
        if (g) out.push([g[0] === g[0].toUpperCase() ? 1 : 0, i]);
      } else {
        const h = data.h[i];
        if (!words.every((w) => h.includes(w))) continue;
        out.push([(h.includes(dq) ? 20 : 0) - h.length / 200, i]);
      }
    }
    return out.sort((a, b) => b[0] - a[0]).map((o) => o[1]);
  }, [data, dq, ch, wanted]);

  const matches = useMemo(() => {
    if (!data || !wanted) return [] as [string, string][];
    const m = new Map<string, string>();
    for (const [a, n] of Object.entries(data.link)) if (wanted(a)) m.set(n, a);
    return [...m].slice(0, 8);
  }, [data, wanted]);

  const label = (p: Pair) => (bn && p[1] ? p[1] : p[0]);

  return (
    <div>
      <div className="sticky top-[var(--header-h)] z-30 -mx-4 bg-[rgb(var(--bg)/0.85)] px-4 pb-3 pt-2 backdrop-blur-xl sm:-mx-6 sm:px-6">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} className="field !py-3 !pl-10 !text-base"
            placeholder={mode === 1 ? L("বাংলা বা ইংরেজিতে লিখুন, যেমন: মন fear", "Type in English or Bangla, e.g. fear dark") : L("রেমেডির নাম, যেমন: sulphur, nux-v", "Remedy name, e.g. sulphur, nux-v")} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button onClick={() => setMode(1)} className={mode === 1 ? "btn btn-sm" : "btn-outline btn-sm"}>{L("লক্ষণ", "Symptom")}</button>
          <button onClick={() => setMode(2)} className={mode === 2 ? "btn btn-sm" : "btn-outline btn-sm"}>{L("রেমেডি", "Remedy")}</button>
          <select value={ch} onChange={(e) => setCh(e.target.value)} className="field !w-auto !min-h-[36px] !py-1 !text-xs">
            <option value="">{L("সব অধ্যায়", "All chapters")}</option>
            {data?.c.map((c, i) => <option key={c[0]} value={i}>{label(c)}</option>)}
          </select>
          {!data && !err && <span className="muted flex items-center gap-1 text-xs"><Loader2 size={14} className="animate-spin" />{L("ডেটা লোড হচ্ছে…", "Loading data…")}</span>}
        </div>
      </div>

      {err && <p className="mt-4 text-sm text-red-600">{L("ডেটা লোড হয়নি। পেজ রিফ্রেশ করুন।", "Could not load data. Please refresh.")}</p>}
      <p className="muted my-3 text-sm">
        {dq.length < 2 || !data
          ? L("অন্তত ২টি অক্ষর লিখুন। ফলাফলের রেমেডিতে চাপ দিলে মেটেরিয়া মেডিকা খুলবে।", "Type at least 2 characters. Tap a remedy in the results to read its Materia Medica.")
          : hits.length ? `${hits.length.toLocaleString()} ${L("টি ফলাফল পাওয়া গেছে", "results found")}` : L("কিছু পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।", "No results. Try a different word.")}
      </p>

      {matches.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {matches.map(([name, abbr]) => <button key={name} onClick={() => setOpen({ abbr, name })} className="btn-outline btn-sm">{L("মেটেরিয়া মেডিকা", "Materia Medica")}: {name}</button>)}
        </div>
      )}

      <div className="space-y-2">
        {data && hits.slice(0, shown).map((i, n) => {
          const x = data.d[i], rem = x[4] ? x[4].split("|") : [];
          const sub = bn && x[3] ? x[3] : x[2];
          return (
            <details key={i + ":" + dq + mode} open={n === 0} className="card !p-0">
              <summary className="cursor-pointer list-none p-3 [&::-webkit-details-marker]:hidden">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-teal-700 dark:text-teal-300">{label(data.c[x[0]])}</div>
                    <div className="font-semibold">{label(data.r[x[1]])}</div>
                    {sub && <div className="muted text-sm">› {sub}</div>}
                  </div>
                  <span className="badge shrink-0">{rem.length} {L("রেমেডি", "remedies")}</span>
                </div>
              </summary>
              <div className="flex flex-wrap gap-1.5 border-t border-slate-100 p-3 dark:border-slate-800">
                {rem.map((r, k) => {
                  const name = data.link[key(r)];
                  const cls = `rounded-full border px-2.5 py-0.5 text-sm ${r[0] === r[0].toUpperCase() ? "border-teal-700 bg-teal-700 font-bold text-white" : "border-slate-300 dark:border-slate-700"} ${wanted?.(r) ? "ring-2 ring-yellow-400" : ""}`;
                  return name
                    ? <button key={k} onClick={() => setOpen({ abbr: r, name })} title={name} className={`${cls} underline decoration-dotted underline-offset-4`}>{r}</button>
                    : <span key={k} className={cls}>{r}</span>;
                })}
              </div>
            </details>
          );
        })}
      </div>
      {hits.length > shown && <button onClick={() => setShown(shown + PAGE)} className="btn-outline mx-auto mt-4 flex">{L("আরও দেখুন", "Show more")}</button>}
      <p className="muted mt-6 text-xs">{L("শুধু শিক্ষামূলক রেফারেন্স। এটি রেমেডি সুপারিশ করে না।", "Educational reference only. It does not recommend remedies.")}</p>

      <dialog ref={dlg} onClose={() => setOpen(null)} className="max-h-[85dvh] w-[min(42rem,94vw)] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6 text-slate-900 backdrop:bg-black/50 dark:bg-slate-900 dark:text-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">{entry?.remedy ?? open?.name}</h2>
            <p className="muted text-sm">{open?.abbr} {entry?.common_name}</p>
          </div>
          <button onClick={() => dlg.current?.close()} aria-label={L("বন্ধ করুন", "Close")} className="btn-outline btn-sm"><X size={16} /></button>
        </div>
        {mmErr && <p className="mt-4 text-sm text-red-600">{L("তথ্য লোড হয়নি। আবার চেষ্টা করুন।", "Could not load. Please try again.")}</p>}
        {!entry && !mmErr && <Loader2 className="mx-auto my-6 animate-spin" />}
        {entry && (
          <div className="mt-4 space-y-4 text-sm leading-relaxed">
            <p>{entry.overview}</p>
            {Object.entries(entry.sections).map(([k, v]) => (
              <section key={k}><h3 className="font-bold text-teal-800 dark:text-teal-300">{bn ? SEC[k] ?? k : k}</h3><p>{v}</p></section>
            ))}
            <p className="muted text-xs">{L("সূত্র: Boericke Materia Medica (স্ক্যান থেকে নেওয়া, বানান ভুল থাকতে পারে)।", "Source: Boericke Materia Medica (scanned text, may contain errors).")}</p>
          </div>
        )}
      </dialog>
    </div>
  );
}
