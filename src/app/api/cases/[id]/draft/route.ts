import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getConfig, UUID_RE } from "@/lib/caseServer";
import { sanitizeState } from "@/lib/caseEngine";
export const dynamic = "force-dynamic";

/** Autosave endpoint: validates against the live JSON config, then saves atomically via RPC (RLS/authorisation enforced in the DB). */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const text = await req.text();
  if (text.length > 600_000) return NextResponse.json({ error: "too large" }, { status: 413 });
  let raw: any; try { raw = JSON.parse(text); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const { config, version } = await getConfig(supabase);
  const state = sanitizeState(config, raw);
  const { data, error } = await supabase.rpc("save_case_state", { p_case: id, p_state: { ...state, config_version: version } });
  if (error) return NextResponse.json({ error: error.message }, { status: /forbidden|not found/.test(error.message) ? 403 : 500 });
  return NextResponse.json({ savedAt: data, state });
}
