"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";

const back = (fd: FormData) => { const b = String(fd.get("back") ?? ""); return b.startsWith("/admin/payments") ? b : "/admin/payments"; };
export async function verifyPayment(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_payment", { p_payment: String(fd.get("id")), p_ok: true, p_reason: null });
  await flash(error ? "error" : "success", error ? error.message : "Payment verified. The student was notified.");
  redirect(back(fd));
}
export async function rejectPayment(fd: FormData) {
  const supabase = await createClient();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) { await flash("error", "Please write the reason for rejection"); redirect(back(fd)); }
  const { error } = await supabase.rpc("review_payment", { p_payment: String(fd.get("id")), p_ok: false, p_reason: reason.slice(0, 300) });
  await flash(error ? "error" : "success", error ? error.message : "Payment rejected. The student was notified and can submit again.");
  redirect(back(fd));
}
