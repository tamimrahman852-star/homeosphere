import Link from "next/link";
import { Frame } from "@/components/Shell";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
const T: [string, string, string][] = [["/profile", "Profile", "Medical history & details"], ["/followups", "Follow-ups", "Your follow-up schedule"], ["/learn", "Learning", "Courses & lessons"], ["/teacher", "Teacher", "Classes & grading"], ["/documents", "Documents", "Private medical files"], ["/notifications", "Notifications", "Latest updates"], ["/support", "Support", "Get help"], ["/repertory", "Repertory", "Reference module"], ["/appointments", "Appointments", "Book & manage"], ["/practitioner", "Practitioner", "Practitioner workspace"], ["/my/admissions", "My admissions", "Applications & payments"]];
const A: [string, string, string][] = [["/admin", "Admin", "Review & manage"], ["/admin/questions", "Question Builder", "Case-taking form"], ["/admin/rules", "Rules", "Conditional logic"], ["/admin/settings", "Settings", "Site & refunds"], ["/admin/analytics", "Analytics", "Usage insights"]];
export default async function Dashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user!.id).single();
  const { data: cases } = await supabase.from("patient_cases").select("id,status,created_at").order("created_at", { ascending: false });
  const { data: isAdmin } = await supabase.rpc("is_admin");
  const { data: isSuper } = await supabase.rpc("has_role", { role_code: "super_admin" });
  const { data: isFinance } = await supabase.rpc("can_finance");
  const { data: duty } = await supabase.from("staff_duties").select("duties").eq("user_id", user!.id).maybeSingle();
  const adminCards: [string, string, string][] = isAdmin ? [...A] : isFinance ? [["/admin/settings", "Finance", "Payments & refunds"]] : [];
  if (isSuper) adminCards.unshift(["/admin/staff", "Staff", "Admins & duties"]);
  return (
    <Frame wide>
      <div className="fade-up">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow">Dashboard</p><h1 className="mt-1">Welcome, {profile?.full_name ?? user!.email}</h1></div>
          <form action="/auth/signout" method="post"><button className="btn btn-ghost btn-sm">Logout</button></form>
        </div>
        <Link href="/cases/new" className="hero mt-6 block transition hover:shadow-lift">
          <p className="eyebrow !text-[#f3d089]">Case taking</p>
          <h2 className="mt-2 !text-2xl !text-white sm:!text-3xl">New / continue case</h2>
          <p className="mt-2 max-w-xl text-sm text-white/80">Fill in your health questionnaire. Your draft is saved so you can resume anytime.</p>
        </Link>
        <h2 className="section-title">Quick access</h2>
        <div className="grid-auto">
          {T.map(([h, l, d]) => <Link key={h} href={h} className="card card-hover block"><b className="block">{l}</b><span className="muted text-sm">{d}</span></Link>)}
        </div>
        {duty && <div className="card mt-6 text-sm"><b className="block">আপনার দায়িত্ব</b><p className="whitespace-pre-line">{duty.duties}</p></div>}
        {adminCards.length > 0 && <><h2 className="section-title">Administration</h2>
        <div className="grid-auto">
          {adminCards.map(([h, l, d]) => <Link key={h} href={h} className="card card-hover block border-gold/40"><b className="block">{l}</b><span className="muted text-sm">{d}</span></Link>)}
        </div></>}
        <h2 className="section-title">My cases</h2>
        <ul className="space-y-3">
          {(cases ?? []).map((c) => <li key={c.id} className="card flex flex-wrap items-center justify-between gap-2 text-sm"><span>{new Date(c.created_at).toLocaleString()}</span><span className="flex items-center gap-3"><span className="badge">{c.status}</span>{c.status !== "draft" && <Link className="link" href={`/cases/${c.id}`}>View / print</Link>}</span></li>)}
          {!cases?.length && <li className="muted card text-sm">No cases yet.</li>}
        </ul>
      </div>
    </Frame>
  );
}
