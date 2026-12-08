import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/caseServer";
export const dynamic = "force-dynamic";
const OK: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const { data: c } = await supabase.from("patient_cases").select("id").eq("id", id).eq("patient_id", user.id).eq("status", "draft").maybeSingle();
  if (!c) return NextResponse.json({ error: "case not editable" }, { status: 403 });
  const f = (await req.formData()).get("file");
  if (!f || typeof f === "string") return NextResponse.json({ error: "no file" }, { status: 400 });
  if (f.size > 5 * 1024 * 1024 || !OK[f.type]) return NextResponse.json({ error: "PDF/JPG/PNG up to 5MB" }, { status: 400 });
  const path = `${user.id}/case-${id}/${crypto.randomUUID()}.${OK[f.type]}`;
  const { error } = await supabase.storage.from("medical-files").upload(path, f, { contentType: f.type });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ path, name: f.name.slice(0, 200), size: f.size, type: f.type });
}
