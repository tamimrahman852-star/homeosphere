import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { Shell } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
async function update(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const pw = String(fd.get("password"));
  if (pw.length < 8 || pw !== String(fd.get("confirm"))) { await flash("error", "Passwords must match and be at least 8 characters."); redirect("/reset-password"); }
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) { await flash("error", error.message); redirect("/reset-password"); }
  await flash("success", "Password updated.");
  await flash("success", "Saved successfully / সংরক্ষিত হয়েছে");
  redirect("/dashboard");
}
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password");
  return <Shell><div className="mx-auto max-w-md pt-2 sm:pt-6"><div className="card relative overflow-hidden !p-6 sm:!p-8"><div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal-500 via-teal-700 to-blue-700" /><h1 className="mb-4 text-2xl font-bold">Set new password</h1>
    <form action={update} className="space-y-3"><input name="password" type="password" minLength={8} required placeholder="New password" className="field" /><input name="confirm" type="password" minLength={8} required placeholder="Confirm password" className="field" /><SubmitButton className="btn w-full">Update password</SubmitButton></form></div></div></Shell>;
}
