import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("id,title,description,fee,colleges(name)").eq("is_published", true);
  return (
    <Shell title="Courses">
      <ul className="space-y-3">{data?.map((c: any) => (
        <li key={c.id} className="rounded border p-3 text-sm"><b>{c.title}</b> {c.colleges?.name && `— ${c.colleges.name}`}<p>{c.description}</p>
          <p className="mt-1">Fee: ৳{c.fee}</p><Link href={`/apply/${c.id}`} className="mt-2 inline-block rounded bg-brand px-3 py-1 text-white">Apply</Link></li>))}
        {!data?.length && <li className="text-slate-500">No courses published yet.</li>}</ul>
    </Shell>);
}
