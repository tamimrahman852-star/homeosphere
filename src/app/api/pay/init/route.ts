import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
// SSLCommerz checkout. Needs SSLCOMMERZ_STORE_ID / SSLCOMMERZ_STORE_PASSWORD and NEXT_PUBLIC_SITE_URL. Sandbox unless PAYMENT_MODE=live.
export async function POST(req: Request) {
  const { SSLCOMMERZ_STORE_ID: id, SSLCOMMERZ_STORE_PASSWORD: pw, NEXT_PUBLIC_SITE_URL: site, PAYMENT_MODE } = process.env;
  if (!id || !pw || !site) return NextResponse.json({ error: "Gateway not configured" }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "login required" }, { status: 401 });
  const { invoice } = await req.json();
  const { data: inv } = await supabase.from("invoices").select("id,amount,status").eq("id", invoice).eq("student_id", user.id).single(); // RLS-scoped
  if (!inv || inv.status === "paid") return NextResponse.json({ error: "invalid invoice" }, { status: 400 });
  const tran = `HS-${inv.id.slice(0, 8)}-${Date.now()}`;
  const admin = adminClient();
  const { error } = await admin.from("payments").insert({ invoice_id: inv.id, user_id: user.id, method: "sslcommerz", transaction_id: tran, amount: inv.amount });
  if (error) return NextResponse.json({ error: "could not start payment" }, { status: 500 });
  const host = PAYMENT_MODE === "live" ? "securepay.sslcommerz.com" : "sandbox.sslcommerz.com";
  const body = new URLSearchParams({ store_id: id, store_passwd: pw, total_amount: String(inv.amount), currency: "BDT", tran_id: tran,
    success_url: `${site}/my/admissions`, fail_url: `${site}/my/admissions?error=Payment%20failed`, cancel_url: `${site}/my/admissions`, ipn_url: `${site}/api/pay/ipn`,
    cus_name: user.email ?? "Student", cus_email: user.email ?? "", cus_add1: "NA", cus_city: "Dhaka", cus_country: "Bangladesh", cus_phone: "01700000000", shipping_method: "NO", product_name: "Course fee", product_category: "Education", product_profile: "non-physical-goods" });
  const r = await fetch(`https://${host}/gwprocess/v4/api.php`, { method: "POST", body });
  const j = await r.json();
  if (!j.GatewayPageURL) return NextResponse.json({ error: "gateway rejected request" }, { status: 502 });
  return NextResponse.json({ url: j.GatewayPageURL });
}
