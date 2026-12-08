import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { UUID_RE } from "@/lib/caseServer";
export const dynamic = "force-dynamic";

/** Short-lived signed link to a file attached to a case. Only the owner, the assigned doctor or an admin may open it. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = new URL(req.url).searchParams.get("path") ?? "";
  if (!UUID_RE.test(id) || !path) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const { data: allowed } = await supabase.rpc("case_can_read", { p_case: id });
  if (!allowed) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { data: row } = await supabase.from("case_responses").select("value").eq("case_id", id).eq("question_code", "r_upload").maybeSingle();
  const files = Array.isArray(row?.value) ? (row!.value as any[]) : [];
  if (!files.some((f) => f.path === path)) {
    // allow any file referenced by this case's responses
    const { data: all } = await supabase.from("case_responses").select("value").eq("case_id", id);
    if (!(all ?? []).some((r: any) => Array.isArray(r.value) && r.value.some((f: any) => f?.path === path))) return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  try {
    const { data, error } = await adminClient().storage.from("medical-files").createSignedUrl(path, 120);
    if (error || !data) return NextResponse.json({ error: "file unavailable" }, { status: 404 });
    return NextResponse.redirect(data.signedUrl);
  } catch { return NextResponse.json({ error: "storage not configured" }, { status: 500 }); }
}
