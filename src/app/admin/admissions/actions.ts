"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";

const back = (fd: FormData) => { const b = String(fd.get("back") ?? ""); return b.startsWith("/admin/admissions") ? b : "/admin/admissions"; };
export async function approveApplication(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_admission", { p_adm: String(fd.get("id")), p_ok: true, p_reason: null });
  await flash(error ? "error" : "success", error ? (error.message.includes("payment not verified") ? "Verify the student's payment first (Payments tab)." : error.message) : "Approved. The student is enrolled and notified.");
  redirect(back(fd));
}
export async function rejectApplication(fd: FormData) {
  const supabase = await createClient();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) { await flash("error", "Please write the reason for rejection"); redirect(back(fd)); }
  const { error } = await supabase.rpc("review_admission", { p_adm: String(fd.get("id")), p_ok: false, p_reason: reason.slice(0, 300) });
  await flash(error ? "error" : "success", error ? error.message : "Application rejected. The student was notified.");
  redirect(back(fd));
}
