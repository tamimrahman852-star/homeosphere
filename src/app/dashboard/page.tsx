import Link from "next/link";
import SubmitButton from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import { Shell } from "@/components/Shell";
import { ClipboardList, UserRound, CalendarClock, GraduationCap, FileText, Bell, LifeBuoy, BookMarked, CreditCard, Stethoscope, Presentation, BarChart3, ListChecks, Settings, Building2, ShieldCheck, HeartPulse } from "lucide-react";
export const dynamic = "force-dynamic";
type T = { href: string; label: string; desc: string; icon: React.ComponentType<{ size?: number }> };
const Tile = ({ t }: { t: T }) => <Link href={t.href} className="tile"><span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300"><t.icon size={20} /></span><b>{t.label}</b><span className="text-xs text-slate-500">{t.desc}</span></Link>;
export default async function Dashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user!.id).single();
  const { data: cases } = await supabase.from("patient_cases").select("id,status,created_at").eq("patient_id", user!.id).order("created_at", { ascending: false }).limit(5);
  const { data: isAdmin } = await supabase.rpc("is_admin");
  const { data: isSuper } = await supabase.rpc("has_role", { role_code: "super_admin" });
  const { data: isFinance } = await supabase.rpc("can_finance");
  const { data: duty } = await supabase.from("staff_duties").select("duties").eq("user_id", user!.id).maybeSingle();
  const { data: roleRows } = await supabase.from("user_roles").select("roles(code)").eq("user_id", user!.id);
  const roles = new Set((roleRows ?? []).map((r: any) => r.roles?.code));
  const staffVisible = (code: string) => isAdmin || roles.has(code);
  const patient: T[] = [
    { href: "/cases/new", label: "Case taking", desc: "Start or continue your case", icon: ClipboardList },
    { href: "/profile", label: "Profile & history", desc: "Details, medications, allergies", icon: UserRound },
    { href: "/appointments", label: "Appointments", desc: "Request and manage visits", icon: CalendarClock },
    { href: "/followups", label: "Follow-ups", desc: "Practitioner follow-up notes", icon: HeartPulse },
    { href: "/documents", label: "Documents", desc: "Private medical files", icon: FileText },
  ];
  const edu: T[] = [
    { href: "/courses", label: "Courses", desc: "Browse and apply", icon: GraduationCap },
    { href: "/my/admissions", label: "My admissions", desc: "Payments and WhatsApp group", icon: CreditCard },
    { href: "/learn", label: "My learning", desc: "Lessons, exams, certificates", icon: BookMarked },
    { href: "/repertory", label: "Repertory", desc: "Reference library", icon: ListChecks },
  ];
  const staff: T[] = [
    { href: "/practitioner", label: "Practitioner", desc: "Apply, verification, case review", icon: Stethoscope },
    { href: "/teacher", label: "Teacher", desc: "Apply or open teacher portal", icon: Presentation },
    { href: "/college", label: "College admin", desc: "Manage your college", icon: Building2 },
  ];
  const admin: T[] = [
    { href: "/admin", label: "Admin", desc: "Payments, admissions, content", icon: ShieldCheck },
    { href: "/admin/applications", label: "Applications", desc: "Approve teachers & practitioners", icon: Stethoscope },
    { href: "/admin/questions", label: "Question builder", desc: "Case-taking questions", icon: ClipboardList },
    { href: "/admin/rules", label: "Rules", desc: "Conditional logic", icon: ListChecks },
    { href: "/admin/analytics", label: "Analytics", desc: "Stats and audit log", icon: BarChart3 },
    { href: "/admin/settings", label: "Settings", desc: "Payment numbers, content, refunds", icon: Settings },
  ];
  const common: T[] = [{ href: "/notifications", label: "Notifications", desc: "Updates for you", icon: Bell }, { href: "/support", label: "Support", desc: "Open a ticket", icon: LifeBuoy }];
  const Section = ({ title, items }: { title: string; items: T[] }) => <section className="mt-8"><h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-3">{items.map((t) => <Tile key={t.href} t={t} />)}</div></section>;
  return (
    <Shell wide>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm text-slate-500">Welcome back</p><h1 className="text-3xl font-bold">{profile?.full_name ?? user!.email}</h1></div>
        <form action="/auth/signout" method="post"><SubmitButton className="btn-outline">Logout</SubmitButton></form>
      </div>
      <Section title="Care" items={patient} /><Section title="Learning & admission" items={edu} /><Section title="Professional" items={staff.filter((x) => x.href !== "/college" || staffVisible("college_admin"))} />
      {duty && <div className="card mt-6 text-sm"><b className="block">আপনার দায়িত্ব</b><p className="whitespace-pre-line">{duty.duties}</p></div>}
      {isAdmin ? <Section title="Administration" items={isSuper ? [{ href: "/admin/staff", label: "Staff", desc: "Admins & duties", icon: ShieldCheck }, ...admin] : admin} /> : isFinance ? <Section title="Finance" items={[{ href: "/admin/settings", label: "Finance", desc: "Payments & refunds", icon: CreditCard }]} /> : null}<Section title="General" items={common} />
      <section className="mt-8"><h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Recent cases</h2>
        <div className="space-y-2">{cases?.map((c) => <div key={c.id} className="card !p-3 flex items-center justify-between text-sm"><span>{new Date(c.created_at).toLocaleString()}</span><span className="flex items-center gap-3"><span className="badge">{c.status}</span>{c.status !== "draft" && <Link className="font-medium text-teal-700 hover:underline dark:text-teal-300" href={`/cases/${c.id}`}>View / print</Link>}</span></div>)}{!cases?.length && <p className="text-sm text-slate-500">No cases yet.</p>}</div></section>
    </Shell>
  );
}
