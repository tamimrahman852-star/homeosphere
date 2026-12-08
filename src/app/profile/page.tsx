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
  const Row = ({ table, id, children }: { table: string; id: string; children: React.ReactNode }) => <li className="flex justify-between card !p-3 text-sm"><span>{children}</span><form action={del}><input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} /><SubmitButton className="btn-outline !px-3 !py-1">✕</SubmitButton></form></li>;
  return (<Shell title="My Profile">
    <p className="mb-2 text-xs text-slate-500">Your ID: {user.id.slice(0, 8).toUpperCase()}</p>
    <form action={saveProfile} className="grid gap-2"><input name="full_name" defaultValue={p?.full_name ?? ""} placeholder="Full name" className={inp} /><input name="phone" defaultValue={p?.phone ?? ""} placeholder="Phone" className={inp} />
      <input name="dob" type="date" defaultValue={pp?.dob ?? ""} className={inp} /><select name="gender" defaultValue={pp?.gender ?? ""} className={inp}><option value="">Gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select>
      <input name="blood_group" defaultValue={pp?.blood_group ?? ""} placeholder="Blood group" className={inp} /><input name="occupation" defaultValue={pp?.occupation ?? ""} placeholder="Occupation" className={inp} /><input name="marital_status" defaultValue={pp?.marital_status ?? ""} placeholder="Marital status" className={inp} /><textarea name="address" defaultValue={pp?.address ?? ""} placeholder="Address" className={inp} /><SubmitButton className="btn w-full">Save</SubmitButton></form>
    {[["history", "Medical history", hist], ["medication", "Current medications", meds], ["allergy", "Allergies", alg]].map(([t, title, rows]: any) => (<section key={t} className="mt-6"><h2 className="font-semibold">{title}</h2>
      <ul className="my-2 space-y-1">{rows?.map((r: any) => <Row key={r.id} table={t === "history" ? "medical_histories" : t === "medication" ? "medications" : "allergies"} id={r.id}>{r.kind && `[${r.kind}] `}{r.description ?? r.name ?? r.substance} {r.dose ?? r.reaction ?? ""}</Row>)}</ul>
      <form action={addItem} className="flex flex-wrap gap-2"><input type="hidden" name="t" value={t} />{t === "history" && <select name="kind" className="field"><option value="past">Past</option><option value="family">Family</option><option value="personal">Personal</option></select>}<input name="a" required placeholder="Details" className="field" />{t !== "history" && <input name="b" placeholder={t === "medication" ? "Dose" : "Reaction"} className="field" />}<SubmitButton className="btn !py-1.5">Add</SubmitButton></form></section>))}
    <h2 className="mt-6 font-semibold">Follow-ups</h2><ul className="text-sm">{fu?.map((f, i) => <li key={i} className="card !p-3">{f.note} {f.due_at && `(due ${new Date(f.due_at).toLocaleDateString()})`}</li>)}{!fu?.length && <li className="text-slate-500">None.</li>}</ul>
    <h2 className="mt-6 font-semibold">Privacy</h2>{req && <p className="text-sm text-green-700">Request recorded. An administrator will process it.</p>}
    <form action={dataRequest} className="flex gap-2"><SubmitButton name="kind" value="export" className="btn-outline !py-1">Request data export</SubmitButton><SubmitButton name="kind" value="deletion" className="btn-outline !py-1">Request account deletion</SubmitButton></form></Shell>);
}
