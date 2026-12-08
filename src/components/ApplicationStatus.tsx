import { Clock, CheckCircle2, XCircle } from "lucide-react";
export default function ApplicationStatus({ status, reason, label }: { status: string; reason?: string | null; label: string }) {
  const s = status === "verified" ? "approved" : status;
  const cfg = s === "approved" ? { I: CheckCircle2, c: "border-green-300 bg-green-50 text-green-900", t: `${label} application approved` }
    : s === "rejected" ? { I: XCircle, c: "border-red-300 bg-red-50 text-red-900", t: `${label} application rejected` }
    : { I: Clock, c: "border-amber-300 bg-amber-50 text-amber-900", t: `${label} application pending — waiting for admin review` };
  return <div className={`mb-4 flex items-start gap-3 rounded-2xl border p-4 text-sm ${cfg.c}`}><cfg.I size={20} className="mt-0.5 shrink-0" /><div><b>{cfg.t}</b>{s === "rejected" && reason && <p className="mt-1">Reason: {reason}</p>}{s === "pending" && <p className="mt-1 opacity-80">You will get a notification when it is reviewed.</p>}</div></div>;
}
