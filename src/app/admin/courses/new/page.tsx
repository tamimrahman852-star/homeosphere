import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import AdminTabs from "@/components/AdminTabs";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { CourseFields } from "../CourseFields";
import { saveCourse } from "../actions";
export const dynamic = "force-dynamic";
export default async function Page() {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) redirect("/dashboard");
  return (
    <Shell title="Create a new course" subtitle="Fill in the details. You can add instructors and application questions right after creating it." wide>
      <AdminTabs active="new" />
      <form action={saveCourse} className="card grid gap-3"><CourseFields /><SubmitButton className="btn w-full">Create course</SubmitButton></form>
    </Shell>);
}
