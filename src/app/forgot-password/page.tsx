import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { siteUrl } from "@/lib/site";
import { Shell } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
async function send(fd: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(String(fd.get("email")).trim(), { redirectTo: `${await siteUrl()}/auth/callback?next=/reset-password` });
  await flash("info", "If that email has an account, a reset link has been sent.");
  await flash("success", "Saved successfully / সংরক্ষিত হয়েছে");
  redirect("/login");
}
export default function Page() {
  return <Shell><div className="mx-auto max-w-md pt-2 sm:pt-6"><div className="card relative overflow-hidden !p-6 sm:!p-8"><div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal-500 via-teal-700 to-blue-700" /><h1 className="mb-4 text-2xl font-bold">Forgot password</h1>
    <form action={send} className="space-y-3"><input name="email" type="email" required placeholder="Your email" className="field" /><SubmitButton className="btn w-full">Send reset link</SubmitButton></form></div></div></Shell>;
}
