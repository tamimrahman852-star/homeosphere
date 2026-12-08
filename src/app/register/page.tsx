import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { siteUrl } from "@/lib/site";
import { Shell } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
async function register(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: String(fd.get("email")).trim(), password: String(fd.get("password")),
    options: { data: { full_name: String(fd.get("full_name")).trim(), phone: String(fd.get("phone") ?? "").trim() }, emailRedirectTo: `${await siteUrl()}/auth/callback` },
  });
  if (error) { await flash("error", error.message); redirect("/register"); }
  if (data.session) { await flash("success", "Account created. Welcome! / অ্যাকাউন্ট তৈরি হয়েছে"); redirect("/dashboard"); }
  await flash("info", "Account created. Check your email and click the verification link, then login.");
  await flash("success", "Saved successfully / সংরক্ষিত হয়েছে");
  redirect("/login");
}
export default async function Register() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");
  return (
    <Shell>
      <div className="mx-auto max-w-md pt-2 sm:pt-6"><div className="card relative overflow-hidden !p-6 sm:!p-8"><div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal-500 via-teal-700 to-blue-700" />
        <h1 className="text-2xl font-bold">Create account / নিবন্ধন</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">Everyone registers here first. Teachers and practitioners then apply from their dashboard and wait for admin approval.</p>
        <form action={register} className="space-y-3">
          <input name="full_name" required placeholder="Full name" className="field" />
          <input name="email" type="email" required autoComplete="email" placeholder="Email" className="field" />
          <input name="phone" type="tel" placeholder="Phone (optional)" className="field" />
          <input name="password" type="password" minLength={8} required autoComplete="new-password" placeholder="Password (min 8)" className="field" />
          <SubmitButton className="btn w-full">Create account</SubmitButton>
        </form>
        <p className="mt-5 text-sm text-slate-500">Have an account? <Link className="font-semibold text-teal-700 hover:underline dark:text-teal-300" href="/login">Login</Link></p>
      </div></div>
    </Shell>);
}
