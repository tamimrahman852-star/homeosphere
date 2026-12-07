import { redirect } from "next/navigation";
import { Frame } from "@/components/Shell";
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
    <Frame>
      <div className="fade-up mx-auto max-w-md">
        <div className="mb-6 text-center"><p className="eyebrow">HomeoSphere</p><h1 className="mt-2">Login / লগইন</h1><p className="muted mt-2 text-sm">Welcome back. Sign in to continue.</p></div>
        <div className="card p-6 shadow-soft sm:p-8">
          {error && <p className="alert alert-error mb-4">{error}</p>}
          <form action={login} className="space-y-4">
            <input name="email" type="email" required placeholder="Email" autoComplete="email" />
            <input name="password" type="password" required placeholder="Password" autoComplete="current-password" />
            <button className="btn btn-primary btn-block">Login</button>
          </form>
        </div>
        <p className="mt-5 text-center text-sm">No account? <Link className="link" href="/register">Register</Link></p>
      </div>
    </Frame>
  );
}
