import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
const OK = ["application/pdf", "image/jpeg", "image/png"];
async function upload(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const f = fd.get("file") as File;
  if (!f || !f.size || f.size > 5 * 1024 * 1024 || !OK.includes(f.type)) redirect("/documents?error=" + encodeURIComponent("Only PDF/JPG/PNG up to 5MB"));
  const path = `${user.id}/${crypto.randomUUID()}.${f.type === "application/pdf" ? "pdf" : f.type === "image/png" ? "png" : "jpg"}`;
  const { error } = await supabase.storage.from("medical-files").upload(path, f, { contentType: f.type });
  if (error) redirect("/documents?error=" + encodeURIComponent(error.message));
  await supabase.from("medical_files").insert({ user_id: user.id, path, original_name: f.name.slice(0, 120) });
  await flash("success", "File uploaded");
  redirect("/documents");
}
async function remove(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const path = String(fd.get("path"));
  await supabase.storage.from("medical-files").remove([path]);
  await supabase.from("medical_files").delete().eq("path", path);
  await flash("success", "File deleted");
  redirect("/documents");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("medical_files").select("*").order("created_at", { ascending: false });
  const files = await Promise.all((data ?? []).map(async (f) => ({ ...f, url: (await supabase.storage.from("medical-files").createSignedUrl(f.path, 300)).data?.signedUrl })));
  return (<Shell title="Medical Documents (private)">{error && <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <form action={upload} className="mb-4 flex gap-2"><input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" required /><SubmitButton className="btn !py-1.5">Upload</SubmitButton></form>
    <ul className="space-y-2">{files.map((f) => <li key={f.id} className="flex justify-between card !p-3 text-sm"><a className="font-medium text-teal-700 underline-offset-2 hover:underline dark:text-teal-300" href={f.url}>{f.original_name}</a>
      <form action={remove}><input type="hidden" name="path" value={f.path} /><SubmitButton className="btn-outline !px-3 !py-1">Delete</SubmitButton></form></li>)}</ul></Shell>);
}
