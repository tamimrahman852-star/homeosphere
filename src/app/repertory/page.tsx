import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
async function add(fd: FormData) {
  "use server";
  const s = await createClient();
  const t = String(fd.get("t"));
  if (t === "source") await s.from("repertory_sources").insert({ name: String(fd.get("name")), license_info: String(fd.get("license")) });
  if (t === "category") await s.from("repertory_categories").insert({ name_bn: String(fd.get("name")), kind: String(fd.get("kind")) });
  if (t === "entry") await s.from("repertory_entries").insert({ source_id: String(fd.get("source")), category_id: String(fd.get("category")) || null, rubric: String(fd.get("name")), note: String(fd.get("note") || "") || null });
  await flash("success", "Added successfully");
  redirect("/repertory");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: admin } = await supabase.rpc("is_admin");
  const [{ data: src }, { data: cats }] = await Promise.all([supabase.from("repertory_sources").select("*"), supabase.from("repertory_categories").select("*")]);
  let qq = supabase.from("repertory_entries").select("id,rubric,note,repertory_sources(name,license_info),repertory_categories(name_bn,kind)").limit(100);
  if (q) qq = qq.ilike("rubric", `%${q.replace(/[%,()]/g, "")}%`);
  const { data } = await qq;
  return (<Shell title="Repertory Reference">
    <p className="mb-3 text-xs text-slate-500">Educational reference only. Content comes from administrator-supplied, licensed sources. This tool does not recommend remedies.</p>
    <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Search rubric" className={inp} /><SubmitButton className="btn !py-1.5">Search</SubmitButton></form>
    <ul className="space-y-2">{data?.map((e: any) => <li key={e.id} className="card !p-3 text-sm"><b>{e.rubric}</b> <span className="text-xs">[{e.repertory_categories?.name_bn ?? "-"}]</span><p>{e.note}</p><p className="text-xs text-slate-500">Source: {e.repertory_sources?.name} — {e.repertory_sources?.license_info}</p></li>)}{!data?.length && <li className="text-sm text-slate-500">No entries.</li>}</ul>
    {admin && <div className="mt-6 grid gap-4">
      <form action={add} className="grid gap-2 card !p-3"><b>Add source (license required)</b><input type="hidden" name="t" value="source" /><input name="name" required placeholder="Source name" className={inp} /><input name="license" required placeholder="License / permission details" className={inp} /><SubmitButton className="btn w-full">Add</SubmitButton></form>
      <form action={add} className="grid gap-2 card !p-3"><b>Add category</b><input type="hidden" name="t" value="category" /><input name="name" required placeholder="Name (Bengali)" className={inp} /><select name="kind" className={inp}>{["general","mental","physical","modality","time","location"].map((k) => <option key={k}>{k}</option>)}</select><SubmitButton className="btn w-full">Add</SubmitButton></form>
      <form action={add} className="grid gap-2 card !p-3"><b>Add entry</b><input type="hidden" name="t" value="entry" /><select name="source" required className={inp}>{src?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><select name="category" className={inp}><option value="">No category</option>{cats?.map((c) => <option key={c.id} value={c.id}>{c.name_bn}</option>)}</select><input name="name" required placeholder="Rubric text" className={inp} /><input name="note" placeholder="Note" className={inp} /><SubmitButton className="btn w-full">Add</SubmitButton></form></div>}
  </Shell>);
}
