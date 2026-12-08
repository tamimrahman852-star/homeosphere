import { BookOpen, ChevronRight } from "lucide-react";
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
  return <Shell title="My Learning"><ul className="space-y-3">{data?.map((e: any) => <li key={e.course_id}><Link className="card card-hover flex items-center gap-3 font-semibold" href={`/learn/${e.course_id}`}><span className="icon-chip"><BookOpen size={20} /></span><span className="flex-1">{e.courses?.title}</span><ChevronRight size={18} className="text-slate-400" /></Link></li>)}{!data?.length && <li className="empty">Not enrolled in any course yet. <Link href="/courses" className="link">Browse courses</Link></li>}</ul></Shell>;
}
