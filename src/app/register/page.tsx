import { redirect } from "next/navigation";
import { Frame } from "@/components/Shell";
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
    <Frame>
      <div className="fade-up mx-auto max-w-md">
        <div className="mb-6 text-center"><p className="eyebrow">HomeoSphere</p><h1 className="mt-2">Register / নিবন্ধন</h1><p className="muted mt-2 text-sm">Create your free account in a minute.</p></div>
        <div className="card p-6 shadow-soft sm:p-8">
          {error && <p className="alert alert-error mb-4">{error}</p>}
          <form action={register} className="space-y-4">
            <input name="full_name" required placeholder="Full name" autoComplete="name" />
            <input name="email" type="email" required placeholder="Email" autoComplete="email" />
            <input name="password" type="password" minLength={8} required placeholder="Password (min 8)" autoComplete="new-password" />
            <button className="btn btn-primary btn-block">Create account</button>
          </form>
        </div>
        <p className="mt-5 text-center text-sm">Have an account? <Link className="link" href="/login">Login</Link></p>
      </div>
    </Frame>
  );
}
