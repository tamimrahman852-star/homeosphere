import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getConfig } from "@/lib/caseServer";
export const dynamic = "force-dynamic";
export async function GET() {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (!ok) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { config, version } = await getConfig(supabase);
  return new NextResponse(JSON.stringify(config, null, 1), { headers: { "content-type": "application/json", "content-disposition": `attachment; filename="case-config-v${version}.json"` } });
}
