import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("enrollments").select("course_id,courses(title)");
  return <Shell title="My Learning"><ul className="space-y-2">{data?.map((e: any) => <li key={e.course_id}><Link className="block rounded border p-3 text-accent" href={`/learn/${e.course_id}`}>{e.courses?.title}</Link></li>)}{!data?.length && <li className="text-sm text-slate-500">Not enrolled in any course yet.</li>}</ul></Shell>;
}
