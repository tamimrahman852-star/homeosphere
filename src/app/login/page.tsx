import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { Shell } from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
async function login(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: String(fd.get("email")).trim(), password: String(fd.get("password")) });
  if (error) { await flash("error", error.message === "Invalid login credentials" ? "Wrong email or password." : error.message); redirect("/login"); }
  await flash("success", "Logged in successfully / সফলভাবে লগইন হয়েছে");
  await flash("success", "Logged in");
  redirect("/dashboard");
}
export default async function Login() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");
  return (
    <Shell>
      <div className="mx-auto max-w-md pt-2 sm:pt-6"><div className="card relative overflow-hidden !p-6 sm:!p-8"><div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal-500 via-teal-700 to-blue-700" />
        <h1 className="text-2xl font-bold">Welcome back / লগইন</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">Sign in to continue to your dashboard.</p>
        <form action={login} className="space-y-3">
          <input name="email" type="email" required autoComplete="email" placeholder="Email" className="field" />
          <input name="password" type="password" required autoComplete="current-password" placeholder="Password" className="field" />
          <SubmitButton className="btn w-full">Login</SubmitButton>
        </form>
        <p className="mt-4 text-sm"><Link className="text-teal-700 hover:underline dark:text-teal-300" href="/forgot-password">Forgot password?</Link></p>
        <p className="mt-2 text-sm text-slate-500">No account? <Link className="font-semibold text-teal-700 hover:underline dark:text-teal-300" href="/register">Register</Link></p>
      </div></div>
    </Shell>);
}
