import { AlertTriangle } from "lucide-react";
import type { Row, Sheet, Lang } from "@/lib/caseEngine";

const RowList = ({ rows, caseId }: { rows: Row[]; caseId: string }) => (
  <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
    {rows.map((r, i) => (
      <div key={r.scope + r.code + i} className="grid gap-0.5 py-1.5 sm:grid-cols-[42%_1fr] sm:gap-3">
        <dt className="muted">{r.prompt}</dt>
        <dd className={`whitespace-pre-wrap break-words ${r.skipped ? "muted italic" : ""} ${r.safety ? "font-semibold text-red-700" : ""}`}>
          {r.files?.length ? r.files.map((f) => <a key={f.path} className="mr-2 text-teal-700 underline" target="_blank" rel="noopener noreferrer" href={`/api/cases/${caseId}/file?path=${encodeURIComponent(f.path)}`}>{f.name}</a>) : r.text}
        </dd>
      </div>
    ))}
  </dl>
);

export function AlertsBanner({ sheet, lang, cfgUi }: { sheet: Sheet; lang: Lang; cfgUi: { emergency: string } }) {
  if (!sheet.alerts.length) return null;
  return (
    <div className="space-y-2" role="alert">
      {sheet.alerts.map((a) => (
        <div key={a.id} className={`rounded-xl border-2 p-3 text-sm ${a.severity === "critical" ? "border-red-700 bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-100" : "border-orange-600 bg-orange-50 text-orange-950 dark:bg-orange-950/30 dark:text-orange-100"}`}>
          <p className="flex items-center gap-2 font-bold"><AlertTriangle size={18} />{lang === "bn" ? "জরুরি সতর্কতা" : "Safety alert"} · {a.severity.toUpperCase()}</p>
          <p className="mt-1">{a.message[lang]}</p><p className="mt-0.5 font-semibold">{a.action[lang]} · {cfgUi.emergency}</p>
        </div>
      ))}
    </div>
  );
}

export default function CaseSheetView({ sheet, lang, caseId, history = true }: { sheet: Sheet; lang: Lang; caseId: string; history?: boolean }) {
  const T = (bn: string, en: string) => (lang === "bn" ? bn : en);
  return (
    <div className="space-y-3">
      <details open className="card !p-3"><summary className="cursor-pointer font-semibold">{T("রোগীর তথ্য", "Patient information")}</summary><div className="mt-2"><RowList rows={sheet.patient} caseId={caseId} /></div></details>
      <h3 className="pt-1 font-semibold text-teal-800 dark:text-teal-300">{T("প্রধান অভিযোগ ও উপসর্গের সারসংক্ষেপ", "Chief complaints & symptom summary")}</h3>
      {sheet.complaints.map((c) => (
        <details key={c.id} open={c.index === 0} className="card !p-3">
          <summary className="cursor-pointer"><b>{T("অভিযোগ", "Complaint")} {c.index + 1}</b>{c.category && <span className="badge ml-2">{c.category}</span>}<p className="mt-1 text-sm">{c.ownWords || <span className="muted">—</span>}</p></summary>
          <div className="mt-2"><RowList rows={c.rows} caseId={caseId} />
            {c.modules.map((m) => <div key={m.id} className="mt-3"><p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{m.id.replace(/_/g, " ")}</p><RowList rows={m.rows} caseId={caseId} /></div>)}</div>
        </details>
      ))}
      {history && sheet.history.length > 0 && <h3 className="pt-1 font-semibold text-teal-800 dark:text-teal-300">{T("ইতিহাস ও সাধারণ তথ্য", "History & general information")}</h3>}
      {history && sheet.history.map((h) => <details key={h.id} className="card !p-3"><summary className="cursor-pointer font-medium">{h.title}</summary><div className="mt-2"><RowList rows={h.rows} caseId={caseId} /></div></details>)}
    </div>
  );
}
