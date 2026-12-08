import { Search, Building2, MapPin, Phone, Mail, Globe } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import SubmitButton from "@/components/SubmitButton";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("colleges").select("*").order("name");
  const s = q?.replace(/[%,()]/g, "");
  if (s) query = query.or(`name.ilike.%${s}%,district.ilike.%${s}%`);
  const { data } = await query;
  return (
    <Shell title="College Directory" subtitle="Administrator-verified homeopathic colleges." wide>
      <form className="mb-6 flex gap-2"><div className="relative flex-1"><Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input name="q" type="search" defaultValue={q} placeholder="Search name or district" className="field !pl-10" /></div><SubmitButton className="btn shrink-0">Search</SubmitButton></form>
      <ul className="grid gap-4 md:grid-cols-2">{data?.map((c) => (
        <li key={c.id} className="card text-sm">
          <div className="flex items-start gap-3"><span className="icon-chip"><Building2 size={20} /></span><div className="min-w-0"><h2 className="text-base font-bold leading-snug sm:text-lg">{c.name}</h2>
            {[c.address, c.district, c.division].some(Boolean) && <p className="mt-1 flex items-start gap-1.5 text-slate-500 dark:text-slate-400"><MapPin size={14} className="mt-0.5 shrink-0" />{[c.address, c.district, c.division].filter(Boolean).join(", ")}</p>}</div></div>
          {(c.phone || c.email || c.website) && <div className="mt-3 flex flex-wrap gap-2">
            {c.phone && <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium dark:bg-slate-800"><Phone size={13} />{c.phone}</a>}
            {c.email && <a href={`mailto:${c.email}`} className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium dark:bg-slate-800"><Mail size={13} className="shrink-0" /><span className="truncate">{c.email}</span></a>}
            {c.website && <a href={/^https?:/.test(c.website) ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium dark:bg-slate-800"><Globe size={13} className="shrink-0" /><span className="truncate">{c.website}</span></a>}</div>}
          {c.approval_info && <p className="mt-3 rounded-lg bg-teal-50/70 px-3 py-2 text-xs text-teal-900 dark:bg-teal-900/30 dark:text-teal-100">Approval info (admin-entered): {c.approval_info}</p>}
          {c.description && <p className="mt-3 leading-relaxed text-slate-600 dark:text-slate-400">{c.description}</p>}</li>))}
        {!data?.length && <li className="empty md:col-span-2">No colleges published yet.</li>}</ul>
    </Shell>);
}
