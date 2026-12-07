import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
async function register(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: String(fd.get("email")), password: String(fd.get("password")),
    options: { data: { full_name: String(fd.get("full_name")) } },
  });
  if (error) redirect("/register?error=" + encodeURIComponent(error.message));
  redirect(data.session ? "/dashboard" : "/login?error=" + encodeURIComponent("Check your email to verify your account, then login."));
}
export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="mb-4 text-2xl font-semibold text-brand">Register / নিবন্ধন</h1>
      {error && <p className="mb-3 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      <form action={register} className="space-y-3">
        <input name="full_name" required placeholder="Full name" className="w-full rounded border p-2 text-slate-900" />
        <input name="email" type="email" required placeholder="Email" className="w-full rounded border p-2 text-slate-900" />
        <input name="password" type="password" minLength={8} required placeholder="Password (min 8)" className="w-full rounded border p-2 text-slate-900" />
        <button className="w-full rounded bg-brand p-2 text-white">Create account</button>
      </form>
      <p className="mt-4 text-sm">Have an account? <Link className="text-accent underline" href="/login">Login</Link></p>
    </main>
  );
}
