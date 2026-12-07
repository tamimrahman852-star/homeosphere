import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
// Never trust the browser redirect or the IPN body: confirm with the gateway's validation API, then check amount + idempotency in SQL.
export async function POST(req: Request) {
  const { SSLCOMMERZ_STORE_ID: id, SSLCOMMERZ_STORE_PASSWORD: pw, PAYMENT_MODE } = process.env;
  if (!id || !pw) return NextResponse.json({ ok: false }, { status: 503 });
  const form = await req.formData();
  const valId = String(form.get("val_id") ?? ""), tran = String(form.get("tran_id") ?? "");
  if (!valId || !tran) return NextResponse.json({ ok: false }, { status: 400 });
  const host = PAYMENT_MODE === "live" ? "securepay.sslcommerz.com" : "sandbox.sslcommerz.com";
  const r = await fetch(`https://${host}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(id)}&store_passwd=${encodeURIComponent(pw)}&format=json`);
  const v = await r.json();
  if (!["VALID", "VALIDATED"].includes(v.status) || v.tran_id !== tran || v.currency !== "BDT") return NextResponse.json({ ok: false }, { status: 400 });
  const { data } = await adminClient().rpc("gateway_confirm", { p_txn: tran, p_amount: Number(v.amount) });
  return NextResponse.json({ ok: !!data });
}
