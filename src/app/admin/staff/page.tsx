import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { finish } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
const R: Record<string, string> = { admin: "অ্যাডমিন", finance_staff: "ফাইন্যান্স স্টাফ", support_staff: "সাপোর্ট স্টাফ" };
async function change(fd: FormData) {
  "use server";
  const s = await createClient();
  const { error } = await s.rpc("set_staff_role", { p_email: String(fd.get("email")), p_role: String(fd.get("role")), p_grant: fd.get("grant") === "1", p_duties: String(fd.get("duties") ?? "") });
  return finish("/admin/staff", error, "Staff updated");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await createClient();
  const { data: ok } = await s.rpc("has_role", { role_code: "super_admin" });
  if (!ok) redirect("/dashboard");
  const { data: staff } = await s.rpc("list_staff");
  return (
    <Shell title="স্টাফ ও অ্যাডমিন">
      {error && <p className="alert alert-error mb-3">{error}</p>}
      <form action={change} className="card mb-6 grid gap-2">
        <b>স্টাফ যোগ করুন বা দায়িত্ব বদলান</b>
        <p className="muted text-sm">ব্যক্তিকে আগে রেজিস্টার করে ইমেইল কনফার্ম করতে হবে।</p>
        <input name="email" type="email" required placeholder="ইমেইল" />
        <select name="role">{Object.entries(R).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <textarea name="duties" placeholder="কী কী কাজ করবেন" />
        <input type="hidden" name="grant" value="1" />
        <SubmitButton className="btn btn-primary">সেভ করুন</SubmitButton>
      </form>
      <ul className="space-y-3">
        {staff?.map((m: any) => (
          <li key={m.email} className="card text-sm">
            <b>{m.full_name || m.email}</b> <span className="muted">{m.email}</span>
            {m.duties && <p className="mt-1 whitespace-pre-line">{m.duties}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {m.roles.map((r: string) => r === "super_admin" ? <span key={r} className="badge">সুপার অ্যাডমিন</span> : (
                <form key={r} action={change}>
                  <input type="hidden" name="email" value={m.email} /><input type="hidden" name="role" value={r} />
                  <SubmitButton className="btn btn-danger btn-sm">{R[r]} সরান</SubmitButton>
                </form>))}
            </div>
          </li>))}
      </ul>
    </Shell>);
}
