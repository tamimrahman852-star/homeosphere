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
    <Shell title="College Directory">
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Search name or district" className="field" /><SubmitButton className="btn !py-1.5">Search</SubmitButton></form>
      <ul className="space-y-3">{data?.map((c) => (
        <li key={c.id} className="card !p-3 text-sm"><b>{c.name}</b><br />{[c.address, c.district, c.division].filter(Boolean).join(", ")}<br />{c.phone} {c.email} {c.website}
          {c.approval_info && <p className="mt-1 text-xs">Approval info (admin-entered): {c.approval_info}</p>}<p className="mt-1">{c.description}</p></li>))}
        {!data?.length && <li className="text-slate-500">No colleges published yet.</li>}</ul>
    </Shell>);
}
