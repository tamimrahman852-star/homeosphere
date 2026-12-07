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
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/cases/new" className="rounded bg-brand px-4 py-2 text-white">New / continue case</Link>
        <Link href="/profile" className="rounded border px-4 py-2">Profile</Link>
        <Link href="/followups" className="rounded border px-4 py-2">Follow-ups</Link>
        <Link href="/learn" className="rounded border px-4 py-2">Learning</Link>
        <Link href="/teacher" className="rounded border px-4 py-2">Teacher</Link>
        <Link href="/documents" className="rounded border px-4 py-2">Documents</Link>
        <Link href="/notifications" className="rounded border px-4 py-2">Notifications</Link>
        <Link href="/support" className="rounded border px-4 py-2">Support</Link>
        <Link href="/repertory" className="rounded border px-4 py-2">Repertory</Link>
        {isAdmin && <Link href="/admin/rules" className="rounded border px-4 py-2">Rules</Link>}
        {isAdmin && <Link href="/admin/settings" className="rounded border px-4 py-2">Settings</Link>}
        {isAdmin && <Link href="/admin/analytics" className="rounded border px-4 py-2">Analytics</Link>}
        <Link href="/appointments" className="rounded border px-4 py-2">Appointments</Link>
        <Link href="/practitioner" className="rounded border px-4 py-2">Practitioner</Link>
        <Link href="/my/admissions" className="rounded border px-4 py-2">My admissions</Link>
        {isAdmin && <Link href="/admin" className="rounded bg-accent px-4 py-2 text-white">Admin</Link>}
        {isAdmin && <Link href="/admin/questions" className="rounded bg-accent px-4 py-2 text-white">Question Builder</Link>}
      </div>
      <h2 className="mt-8 font-semibold">My cases</h2>
      <ul className="mt-2 space-y-2">
        {(cases ?? []).map((c) => <li key={c.id} className="rounded border p-3 text-sm">{new Date(c.created_at).toLocaleString()} — <b>{c.status}</b> {c.status !== "draft" && <Link className="ml-2 text-accent underline" href={`/cases/${c.id}`}>View / print</Link>}</li>)}
        {!cases?.length && <li className="text-sm text-slate-500">No cases yet.</li>}
      </ul>
    </main>
  );
}
