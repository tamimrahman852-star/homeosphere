import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
async function login(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: String(fd.get("email")), password: String(fd.get("password")) });
  if (error) redirect("/login?error=" + encodeURIComponent(error.message));
  redirect("/dashboard");
}
export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="mb-4 text-2xl font-semibold text-brand">Login / লগইন</h1>
      {error && <p className="mb-3 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      <form action={login} className="space-y-3">
        <input name="email" type="email" required placeholder="Email" className="w-full rounded border p-2 text-slate-900" />
        <input name="password" type="password" required placeholder="Password" className="w-full rounded border p-2 text-slate-900" />
        <button className="w-full rounded bg-brand p-2 text-white">Login</button>
      </form>
      <p className="mt-4 text-sm">No account? <Link className="text-accent underline" href="/register">Register</Link></p>
    </main>
  );
}
