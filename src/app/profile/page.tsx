import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell, inp } from "@/components/Shell";
export const dynamic = "force-dynamic";
const v = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim() || null;
async function saveProfile(fd: FormData) {
  "use server";
  const s = await createClient(); const { data: { user } } = await s.auth.getUser();
  await s.from("profiles").update({ full_name: v(fd, "full_name"), phone: v(fd, "phone") }).eq("id", user!.id);
  await s.from("patient_profiles").upsert({ user_id: user!.id, dob: v(fd, "dob"), gender: v(fd, "gender"), blood_group: v(fd, "blood_group"), address: v(fd, "address"), occupation: v(fd, "occupation"), marital_status: v(fd, "marital_status"), updated_at: new Date().toISOString() });
  await flash("success", "Profile saved / প্রোফাইল সংরক্ষিত");
  redirect("/profile");
}
async function addItem(fd: FormData) {
  "use server";
  const s = await createClient(); const { data: { user } } = await s.auth.getUser(); const u = user!.id; const t = String(fd.get("t"));
  if (t === "history") await s.from("medical_histories").insert({ user_id: u, kind: String(fd.get("kind")), description: String(fd.get("a")) });
  if (t === "medication") await s.from("medications").insert({ user_id: u, name: String(fd.get("a")), dose: v(fd, "b") });
  if (t === "allergy") await s.from("allergies").insert({ user_id: u, substance: String(fd.get("a")), reaction: v(fd, "b") });
  await flash("success", "Added");
  redirect("/profile");
}
async function del(fd: FormData) { "use server"; const s = await createClient(); await s.from(String(fd.get("table")) as "medications").delete().eq("id", String(fd.get("id"))); redirect("/profile"); }
async function dataRequest(fd: FormData) { "use server"; const s = await createClient(); const { data: { user } } = await s.auth.getUser(); await s.from("data_requests").insert({ user_id: user!.id, kind: String(fd.get("kind")) }); redirect("/profile?req=1"); }
export default async function Page({ searchParams }: { searchParams: Promise<{ req?: string }> }) {
  const { req } = await searchParams;
  const s = await createClient(); const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: p }, { data: pp }, { data: hist }, { data: meds }, { data: alg }, { data: fu }] = await Promise.all([
    s.from("profiles").select("*").eq("id", user.id).single(), s.from("patient_profiles").select("*").eq("user_id", user.id).maybeSingle(),
    s.from("medical_histories").select("*"), s.from("medications").select("*"), s.from("allergies").select("*"), s.from("followups").select("note,due_at,created_at,patient_cases!inner(patient_id)").eq("patient_cases.patient_id", user.id).order("created_at", { ascending: false })]);
  const Row = ({ table, id, children }: { table: string; id: string; children: React.ReactNode }) => <li className="card flex items-center justify-between gap-3 !p-3.5 text-sm"><span className="min-w-0">{children}</span><form action={del} className="shrink-0"><input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} /><SubmitButton className="btn-outline btn-sm">✕</SubmitButton></form></li>;
  return (<Shell title="My Profile">
    <p className="mb-3 inline-block rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">Your ID: {user.id.slice(0, 8).toUpperCase()}</p>
    <form action={saveProfile} className="card grid gap-3 sm:grid-cols-2"><input name="full_name" defaultValue={p?.full_name ?? ""} placeholder="Full name" className={inp} /><input name="phone" defaultValue={p?.phone ?? ""} placeholder="Phone" className={inp} />
      <input name="dob" type="date" defaultValue={pp?.dob ?? ""} className={inp} /><select name="gender" defaultValue={pp?.gender ?? ""} className={inp}><option value="">Gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select>
      <input name="blood_group" defaultValue={pp?.blood_group ?? ""} placeholder="Blood group" className={inp} /><input name="occupation" defaultValue={pp?.occupation ?? ""} placeholder="Occupation" className={inp} /><input name="marital_status" defaultValue={pp?.marital_status ?? ""} placeholder="Marital status" className={inp} /><textarea name="address" defaultValue={pp?.address ?? ""} placeholder="Address" className={`${inp} sm:col-span-2`} /><SubmitButton className="btn w-full sm:col-span-2">Save</SubmitButton></form>
    {[["history", "Medical history", hist], ["medication", "Current medications", meds], ["allergy", "Allergies", alg]].map(([t, title, rows]: any) => (<section key={t} className="mt-8"><h2 className="h2 !mt-0">{title}</h2>
      <ul className="my-2 space-y-1">{rows?.map((r: any) => <Row key={r.id} table={t === "history" ? "medical_histories" : t === "medication" ? "medications" : "allergies"} id={r.id}>{r.kind && `[${r.kind}] `}{r.description ?? r.name ?? r.substance} {r.dose ?? r.reaction ?? ""}</Row>)}</ul>
      <form action={addItem} className="form-row"><input type="hidden" name="t" value={t} />{t === "history" && <select name="kind" className="field"><option value="past">Past</option><option value="family">Family</option><option value="personal">Personal</option></select>}<input name="a" required placeholder="Details" className="field" />{t !== "history" && <input name="b" placeholder={t === "medication" ? "Dose" : "Reaction"} className="field" />}<SubmitButton className="btn">Add</SubmitButton></form></section>))}
    <h2 className="h2">Follow-ups</h2><ul className="space-y-2 text-sm">{fu?.map((f, i) => <li key={i} className="card !p-3">{f.note} {f.due_at && `(due ${new Date(f.due_at).toLocaleDateString()})`}</li>)}{!fu?.length && <li className="empty">None.</li>}</ul>
    <h2 className="h2">Privacy</h2>{req && <p className="text-sm text-green-700">Request recorded. An administrator will process it.</p>}
    <form action={dataRequest} className="flex flex-col gap-2 sm:flex-row"><SubmitButton name="kind" value="export" className="btn-outline">Request data export</SubmitButton><SubmitButton name="kind" value="deletion" className="btn-outline !text-red-700 hover:!border-red-500 dark:!text-red-300">Request account deletion</SubmitButton></form></Shell>);
}
