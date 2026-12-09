import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Shell } from "@/components/Shell";
import { createClient } from "@/lib/supabase/server";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const bn = (await siteLang()) === "bn";
  const { data: rows, error } = await supabase.rpc("chat_inbox");
  return (
    <Shell title={bn ? "মেসেজ" : "Messages"} subtitle={bn ? "ডাক্তার ও রোগীর সরাসরি চ্যাট" : "Live chat between doctors and patients"}>
      {error && <p className="alert-error">{error.message}</p>}
      <div className="space-y-2">
        {(rows as any[] | null)?.map((r) => (
          <Link key={r.case_id} href={`/chat/${r.case_id}`} className="card card-hover flex items-center gap-3 !p-3.5">
            <span className="icon-chip"><MessageCircle size={20} /></span>
            <span className="min-w-0 flex-1"><b className="block truncate">{r.role === "patient" ? (bn ? "ডা. " : "Dr. ") : ""}{r.other_name ?? "—"}</b>
              <span className="muted block truncate text-sm">{r.last_body ?? (bn ? "এখনো কোনো বার্তা নেই" : "No messages yet")}</span></span>
            <span className="flex flex-col items-end gap-1 text-xs"><span className="muted">{r.last_at && new Date(r.last_at).toLocaleDateString()}</span>{Number(r.unread) > 0 && <span className="badge !bg-red-600 !text-white">{r.unread}</span>}</span>
          </Link>))}
        {!rows?.length && <p className="empty">{bn ? "কোনো কথোপকথন নেই। কেস ডাক্তারকে পাঠালে চ্যাট শুরু হবে।" : "No conversations yet. Chat starts when a case is sent to a doctor."}</p>}
      </div>
    </Shell>
  );
}
