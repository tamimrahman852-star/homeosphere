import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export default async function Dashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user!.id).single();
  const { data: cases } = await supabase.from("patient_cases").select("id,status,created_at").order("created_at", { ascending: false });
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return (
    <main className="mx-auto max-w-3xl p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-brand">Welcome, {profile?.full_name ?? user!.email}</h1>
        <form action="/auth/signout" method="post"><button className="rounded border px-3 py-1 text-sm">Logout</button></form>
      </div>
      <div className="mt-6 flex gap-3">
        <Link href="/cases/new" className="rounded bg-brand px-4 py-2 text-white">New / continue case</Link>
        <Link href="/appointments" className="rounded border px-4 py-2">Appointments</Link>
        <Link href="/practitioner" className="rounded border px-4 py-2">Practitioner</Link>
        <Link href="/my/admissions" className="rounded border px-4 py-2">My admissions</Link>
        {isAdmin && <Link href="/admin" className="rounded bg-accent px-4 py-2 text-white">Admin</Link>}
        {isAdmin && <Link href="/admin/questions" className="rounded bg-accent px-4 py-2 text-white">Question Builder</Link>}
      </div>
      <h2 className="mt-8 font-semibold">My cases</h2>
      <ul className="mt-2 space-y-2">
        {(cases ?? []).map((c) => <li key={c.id} className="rounded border p-3 text-sm">{new Date(c.created_at).toLocaleString()} — <b>{c.status}</b></li>)}
        {!cases?.length && <li className="text-sm text-slate-500">No cases yet.</li>}
      </ul>
    </main>
  );
}
