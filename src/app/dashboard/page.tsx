import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, BarChart3, BookMarked, CalendarClock, CheckCircle2, ClipboardCheck, ClipboardList, CreditCard, FileText, FilePenLine, GraduationCap, HeartPulse, LifeBuoy, ListChecks, MessageCircle, Presentation, Settings, ShieldCheck, Stethoscope, UserRound, Users, Wallet, Award, BookOpen, Bell, UserPlus } from "lucide-react";
import SubmitButton from "@/components/SubmitButton";
import { Shell } from "@/components/Shell";
import { Block, Notice, Row, Stat, Tiles } from "@/components/DashboardParts";
import { createClient } from "@/lib/supabase/server";
import { siteLang } from "@/lib/caseServer";
export const dynamic = "force-dynamic";
type S = Record<string, any>;
const VIEWS = ["admin", "finance", "doctor", "teacher", "student", "patient"] as const;
type View = (typeof VIEWS)[number];
const DS: Record<string, [string, string]> = { none: ["ডাক্তারকে পাঠানো হয়নি", "Not sent to a doctor"], sent: ["ডাক্তারের কাছে পাঠানো হয়েছে", "Sent to doctor"], viewed: ["ডাক্তার দেখেছেন", "Doctor opened it"], replied: ["ডাক্তার উত্তর দিয়েছেন", "Doctor replied"] };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view: q } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const bn = (await siteLang()) === "bn", T = (b: string, e: string) => (bn ? b : e);
  const [{ data: profile }, { data: stats }, { data: duty }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase.rpc("dashboard_stats"), supabase.from("staff_duties").select("duties").eq("user_id", user.id).maybeSingle(),
  ]);
  const st = (stats ?? {}) as S, roles: string[] = st.roles ?? [];
  const has: Record<View, boolean> = {
    admin: !!st.admin, finance: !!st.finance && !st.admin, doctor: !!st.doctor, teacher: !!st.teacher,
    student: roles.includes("student") || (st.student?.enrolled ?? 0) > 0 || (st.student?.applications ?? 0) > 0, patient: true,
  };
  const avail = VIEWS.filter((v) => has[v]);
  const view = (avail.includes(q as View) ? q : avail[0]) as View;
  const label: Record<View, [string, string]> = { admin: ["অ্যাডমিন", "Admin"], finance: ["ফাইন্যান্স", "Finance"], doctor: ["ডাক্তার", "Doctor"], teacher: ["শিক্ষক", "Teacher"], student: ["শিক্ষার্থী", "Student"], patient: ["রোগী", "Patient"] };
  const p = st.patient ?? {}, s = st.student ?? {}, d = st.doctor ?? {}, t = st.teacher ?? {}, a = st.admin ?? {};

  // ----- view specific lists -----
  let body: React.ReactNode = null;
  if (view === "patient") {
    const [{ data: cases }, { data: docs }, { data: inbox }, { data: appts }] = await Promise.all([
      supabase.from("patient_cases").select("id,status,engine,doctor_id,doctor_status,created_at,updated_at").eq("patient_id", user.id).order("created_at", { ascending: false }).limit(5),
      supabase.rpc("directory_doctors"), supabase.rpc("chat_inbox"),
      supabase.from("appointments").select("id,requested_at,status,practitioner_id").eq("patient_id", user.id).in("status", ["requested", "confirmed"]).gte("requested_at", new Date().toISOString()).order("requested_at").limit(3),
    ]);
    const dn = (id: string | null) => (docs as any[] | null)?.find((x) => x.user_id === id)?.full_name;
    body = (<>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat href="/cases" label={T("চলমান ড্রাফট", "Drafts in progress")} value={p.drafts ?? 0} icon={FilePenLine} tone="warn" />
        <Stat href="/cases" label={T("ডাক্তারের কাছে পাঠানো হয়নি", "Not sent to a doctor")} value={p.not_sent ?? 0} icon={ClipboardList} tone="warn" />
        <Stat href="/chat" label={T("অপঠিত মেসেজ", "Unread messages")} value={p.unread ?? 0} icon={MessageCircle} tone="danger" />
        <Stat href="/appointments" label={T("আসন্ন অ্যাপয়েন্টমেন্ট", "Upcoming appointments")} value={p.appointments ?? 0} icon={CalendarClock} />
      </section>
      {(p.unread ?? 0) > 0 && <Notice tone="info"><Link href="/chat" className="font-semibold underline">{T(`আপনার ডাক্তারের ${p.unread}টি নতুন মেসেজ আছে`, `You have ${p.unread} new message(s) from your doctor`)}</Link></Notice>}
      <Tiles title={T("আমার স্বাস্থ্য", "My care")} items={[
        { href: "/cases/new", label: T("নতুন কেস / চালিয়ে যান", "Case taking"), desc: T("সমস্যা অনুযায়ী প্রশ্নের উত্তর দিন", "Answer questions about your problem"), icon: ClipboardList },
        { href: "/practitioners", label: T("ডাক্তার খুঁজুন", "Find a doctor"), desc: T("যাচাইকৃত চিকিৎসক", "Verified practitioners"), icon: Stethoscope },
        { href: "/chat", label: T("মেসেজ", "Messages"), desc: T("ডাক্তারের সঙ্গে লাইভ চ্যাট", "Live chat with your doctor"), icon: MessageCircle, badge: p.unread },
        { href: "/appointments", label: T("অ্যাপয়েন্টমেন্ট", "Appointments"), desc: T("অনুরোধ ও ব্যবস্থাপনা", "Request and manage"), icon: CalendarClock },
        { href: "/followups", label: T("ফলো-আপ", "Follow-ups"), desc: T("ডাক্তারের নির্দেশনা", "Doctor follow-up notes"), icon: HeartPulse },
        { href: "/documents", label: T("ডকুমেন্ট", "Documents"), desc: T("ব্যক্তিগত মেডিকেল ফাইল", "Private medical files"), icon: FileText },
        { href: "/profile", label: T("প্রোফাইল ও ইতিহাস", "Profile & history"), desc: T("ওষুধ, অ্যালার্জি", "Medications, allergies"), icon: UserRound },
      ]} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Block title={T("আমার কেস", "My cases")} href="/cases" empty={T("এখনো কোনো কেস নেই। \"কেস টেকিং\" থেকে শুরু করুন।", "No cases yet. Start with Case taking.")}>
          {cases?.map((c) => <Row key={c.id} href={c.status === "draft" && c.engine ? "/cases/new" : `/cases/${c.id}`} title={`#${c.id.slice(0, 8).toUpperCase()} · ${new Date(c.created_at).toLocaleDateString()}`} meta={c.status === "draft" ? T("ড্রাফট: চালিয়ে যান", "Draft: continue") : c.engine ? `${DS[c.doctor_status]?.[bn ? 0 : 1]}${dn(c.doctor_id) ? ` · ${T("ডা.", "Dr.")} ${dn(c.doctor_id)}` : ""}` : "—"} badge={c.status === "draft" ? T("ড্রাফট", "Draft") : T("জমা", "Submitted")} />)}</Block>
        <Block title={T("মেসেজ ও অ্যাপয়েন্টমেন্ট", "Messages & appointments")} href="/chat" empty={T("কোনো মেসেজ বা আসন্ন অ্যাপয়েন্টমেন্ট নেই।", "No messages or upcoming appointments.")}>
          {(inbox as any[] | null)?.slice(0, 3).map((r) => <Row key={r.case_id} href={`/chat/${r.case_id}`} title={`${T("ডা.", "Dr.")} ${r.other_name ?? ""}`} meta={r.last_body ?? T("এখনো মেসেজ নেই", "No messages yet")} badge={Number(r.unread) > 0 ? `${r.unread} ${T("নতুন", "new")}` : undefined} />)}
          {appts?.map((x) => <Row key={x.id} href="/appointments" title={new Date(x.requested_at).toLocaleString(bn ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short" })} meta={dn(x.practitioner_id) ? `${T("ডা.", "Dr.")} ${dn(x.practitioner_id)}` : T("যেকোনো ডাক্তার", "Any practitioner")} badge={x.status} />)}</Block>
      </div>
      {!has.doctor && !has.teacher && <Tiles title={T("আপনি কি যোগ দিতে চান?", "Want to do more?")} items={[
        { href: "/courses", label: T("কোর্সে ভর্তি হন", "Enrol in a course"), desc: T("শিক্ষার্থী হিসেবে আবেদন", "Apply as a student"), icon: GraduationCap },
        { href: "/practitioner", label: T("ডাক্তার হিসেবে আবেদন", "Apply as practitioner"), desc: T("যাচাইয়ের জন্য আবেদন", "Apply for verification"), icon: UserPlus },
        { href: "/teacher", label: T("শিক্ষক হিসেবে আবেদন", "Apply as teacher"), desc: T("কোর্স পড়ানোর জন্য", "To teach courses"), icon: Presentation },
      ]} />}
    </>);
  }
  if (view === "student") {
    const [{ data: enr }, { data: adms }, { data: notices }] = await Promise.all([
      supabase.from("enrollments").select("course_id,courses(title)").eq("student_id", user.id),
      supabase.from("admissions").select("id,status,courses(title),invoices(status)").eq("student_id", user.id).neq("status", "approved").order("created_at", { ascending: false }).limit(5),
      supabase.from("notices").select("id,title,created_at").eq("is_published", true).order("created_at", { ascending: false }).limit(3),
    ]);
    const cids = (enr ?? []).map((e) => e.course_id);
    const [{ data: les }, { data: done }] = cids.length ? await Promise.all([supabase.from("lessons").select("id,course_id").in("course_id", cids), supabase.from("lesson_progress").select("lesson_id").eq("student_id", user.id)]) : [{ data: [] }, { data: [] }];
    const doneSet = new Set((done ?? []).map((x: any) => x.lesson_id));
    const pct = (cid: string) => { const l = (les ?? []).filter((x: any) => x.course_id === cid); return l.length ? Math.round((l.filter((x: any) => doneSet.has(x.id)).length / l.length) * 100) : 0; };
    body = (<>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat href="/learn" label={T("আমার কোর্স", "Enrolled courses")} value={s.enrolled ?? 0} icon={BookOpen} tone="good" />
        <Stat href="/my/admissions" label={T("ফি জমা বাকি", "Payment due")} value={s.unpaid ?? 0} icon={Wallet} tone="danger" />
        <Stat href="/learn" label={T("জমা দেওয়ার অ্যাসাইনমেন্ট", "Assignments to submit")} value={s.assignments ?? 0} icon={FilePenLine} tone="warn" />
        <Stat href="/learn" label={T("বাকি পরীক্ষা", "Exams to take")} value={s.exams ?? 0} icon={ClipboardCheck} tone="warn" />
      </section>
      {(s.unpaid ?? 0) > 0 && <Notice tone="warn"><Link href="/my/admissions" className="font-semibold underline">{T("ভর্তি সম্পন্ন করতে ফি জমা দিন", "Pay your fee to complete admission")}</Link></Notice>}
      {(s.payment_pending ?? 0) > 0 && <Notice tone="info">{T("আপনার পেমেন্ট যাচাইয়ের অপেক্ষায় আছে।", "Your payment is awaiting verification.")}</Notice>}
      <Tiles title={T("শিক্ষা", "Learning")} items={[
        { href: "/learn", label: T("আমার ক্লাস", "My learning"), desc: T("লেসন, পরীক্ষা, সার্টিফিকেট", "Lessons, exams, certificates"), icon: BookMarked },
        { href: "/courses", label: T("কোর্সসমূহ", "Courses"), desc: T("নতুন কোর্সে আবেদন", "Browse and apply"), icon: GraduationCap },
        { href: "/my/admissions", label: T("আমার ভর্তি", "My admissions"), desc: T("পেমেন্ট ও হোয়াটসঅ্যাপ গ্রুপ", "Payments and WhatsApp group"), icon: CreditCard, badge: s.unpaid },
        { href: "/repertory", label: T("রেপার্টরি", "Repertory"), desc: T("রেফারেন্স লাইব্রেরি", "Reference library"), icon: ListChecks },
        { href: "/notices", label: T("নোটিশ", "Notices"), desc: T("সর্বশেষ ঘোষণা", "Latest announcements"), icon: Bell },
        { href: "/learn", label: T("সার্টিফিকেট", "Certificates"), desc: `${s.certificates ?? 0} ${T("টি অর্জিত", "earned")}`, icon: Award },
      ]} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Block title={T("আমার কোর্স ও অগ্রগতি", "My courses & progress")} href="/learn" empty={T("এখনো কোনো কোর্সে ভর্তি হননি।", "You are not enrolled in a course yet.")}>
          {enr?.map((e: any) => <Link key={e.course_id} href={`/learn/${e.course_id}`} className="card card-hover block !p-3 text-sm"><div className="flex justify-between gap-2"><b className="truncate">{e.courses?.title}</b><span className="muted text-xs">{pct(e.course_id)}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-2 rounded-full bg-teal-600" style={{ width: `${pct(e.course_id)}%` }} /></div></Link>)}</Block>
        <Block title={T("আবেদনের অবস্থা", "Application status")} href="/my/admissions" empty={T("কোনো চলমান আবেদন নেই।", "No pending applications.")}>
          {adms?.map((x: any) => { const inv = Array.isArray(x.invoices) ? x.invoices[0] : x.invoices; return <Row key={x.id} href="/my/admissions" title={x.courses?.title} meta={x.status === "rejected" ? T("প্রত্যাখ্যাত", "Rejected") : inv?.status === "paid" ? T("পেমেন্ট যাচাই হয়েছে, অনুমোদনের অপেক্ষা", "Paid, awaiting approval") : T("ফি জমা দিন", "Pay the fee")} badge={x.status} />; })}
          {notices?.map((n) => <Row key={n.id} href="/notices" title={n.title} meta={new Date(n.created_at).toLocaleDateString()} />)}</Block>
      </div></>);
  }
  if (view === "doctor") {
    const [{ data: cases }, { data: reqs }] = await Promise.all([
      supabase.from("patient_cases").select("id,doctor_status,alerts,sent_at,patient_id").neq("status", "draft").eq("doctor_id", user.id).in("doctor_status", ["sent", "viewed"]).order("sent_at", { ascending: false }).limit(8),
      supabase.from("appointments").select("id,requested_at,patient_id,reason").eq("practitioner_id", user.id).eq("status", "requested").order("requested_at").limit(5),
    ]);
    const pids = [...new Set([...(cases ?? []).map((c) => c.patient_id), ...(reqs ?? []).map((r) => r.patient_id)])];
    const { data: names } = pids.length ? await supabase.from("profiles").select("id,full_name").in("id", pids) : { data: [] };
    const nm = (id: string) => names?.find((n) => n.id === id)?.full_name ?? T("রোগী", "Patient");
    const sorted = [...(cases ?? [])].sort((x, y) => (Array.isArray(y.alerts) ? y.alerts.length : 0) - (Array.isArray(x.alerts) ? x.alerts.length : 0));
    body = (<>
      {d.status !== "verified" && <Notice tone={d.status === "rejected" ? "bad" : "warn"}>{d.status === "pending" ? T("আপনার চিকিৎসক আবেদন যাচাইয়ের অপেক্ষায় আছে। যাচাই না হওয়া পর্যন্ত রোগীরা কেস পাঠাতে পারবেন না।", "Your practitioner application is pending verification. Patients cannot send you cases until you are verified.") : T("আপনার আবেদন গৃহীত হয়নি।", "Your application was not approved.")} <Link href="/practitioner" className="font-semibold underline">{T("খুলুন", "Open")}</Link></Notice>}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat href="/practitioner" label={T("নতুন কেস (পর্যালোচনা বাকি)", "New cases to review")} value={d.new_cases ?? 0} icon={ClipboardList} tone="warn" />
        <Stat href="/practitioner" label={T("জরুরি সতর্কতাসহ কেস", "Cases with safety alerts")} value={d.urgent ?? 0} icon={AlertTriangle} tone="danger" />
        <Stat href="/chat" label={T("অপঠিত মেসেজ", "Unread messages")} value={d.unread ?? 0} icon={MessageCircle} tone="danger" />
        <Stat href="/appointments" label={T("অ্যাপয়েন্টমেন্ট অনুরোধ", "Appointment requests")} value={d.appt_requests ?? 0} icon={CalendarClock} tone="warn" />
      </section>
      <Tiles title={T("আমার কাজ", "My work")} items={[
        { href: "/practitioner", label: T("কেস ইনবক্স", "Case inbox"), desc: T("রোগীর কেস পর্যালোচনা", "Review patient cases"), icon: Stethoscope, badge: d.new_cases },
        { href: "/chat", label: T("রোগীদের সঙ্গে চ্যাট", "Patient chat"), desc: T("লাইভ মেসেজ", "Live messages"), icon: MessageCircle, badge: d.unread },
        { href: "/appointments", label: T("অ্যাপয়েন্টমেন্ট", "Appointments"), desc: `${d.upcoming ?? 0} ${T("টি নিশ্চিত", "confirmed upcoming")}`, icon: CalendarClock, badge: d.appt_requests },
        { href: "/repertory", label: T("রেপার্টরি", "Repertory"), desc: T("রেফারেন্স", "Reference library"), icon: ListChecks },
      ]} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Block title={T("পর্যালোচনার অপেক্ষায় কেস (জরুরি আগে)", "Cases awaiting review (urgent first)")} href="/practitioner" empty={T("কোনো নতুন কেস নেই।", "No new cases.")}>
          {sorted.map((c) => { const n = Array.isArray(c.alerts) ? c.alerts.length : 0; return <Row key={c.id} href={`/cases/${c.id}`} danger={n > 0} title={`${nm(c.patient_id)} · #${c.id.slice(0, 8).toUpperCase()}`} meta={`${c.sent_at ? new Date(c.sent_at).toLocaleString() : ""}${n ? ` · ⚠ ${n} ${T("সতর্কতা", "alert(s)")}` : ""}`} badge={c.doctor_status === "sent" ? T("নতুন", "New") : T("দেখা হয়েছে", "Opened")} />; })}</Block>
        <Block title={T("অ্যাপয়েন্টমেন্ট অনুরোধ", "Appointment requests")} href="/appointments" empty={T("কোনো অনুরোধ নেই।", "No pending requests.")}>
          {reqs?.map((r) => <Row key={r.id} href="/appointments" title={nm(r.patient_id)} meta={`${new Date(r.requested_at).toLocaleString()}${r.reason ? ` · ${r.reason}` : ""}`} badge={T("নিশ্চিত করুন", "Confirm")} />)}</Block>
      </div></>);
  }
  if (view === "teacher") {
    const { data: mine } = await supabase.from("course_teachers").select("course_id,courses(id,title)").eq("teacher_id", user.id);
    body = (<>
      {t.status && t.status !== "approved" && <Notice tone={t.status === "rejected" ? "bad" : "warn"}>{t.status === "pending" ? T("শিক্ষক আবেদন যাচাইয়ের অপেক্ষায়।", "Your teacher application is pending review.") : T("আপনার শিক্ষক আবেদন গৃহীত হয়নি।", "Your teacher application was not approved.")} <Link href="/teacher" className="font-semibold underline">{T("খুলুন", "Open")}</Link></Notice>}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat href="/teacher" label={T("আমার কোর্স", "My courses")} value={t.courses ?? 0} icon={BookOpen} />
        <Stat href="/teacher" label={T("শিক্ষার্থী", "Students")} value={t.students ?? 0} icon={Users} tone="good" />
        <Stat href="/teacher" label={T("গ্রেড দেওয়া বাকি", "Submissions to grade")} value={t.to_grade ?? 0} icon={FilePenLine} tone="warn" />
        <Stat href="/teacher" label={T("পরীক্ষা / অ্যাসাইনমেন্ট", "Exams / assignments")} value={`${t.exams ?? 0} / ${t.assignments ?? 0}`} icon={ClipboardCheck} />
      </section>
      <Tiles title={T("আমার কাজ", "My work")} items={[
        { href: "/teacher", label: T("টিচার পোর্টাল", "Teacher portal"), desc: T("লেসন, অ্যাসাইনমেন্ট, পরীক্ষা, ঘোষণা", "Lessons, assignments, exams, announcements"), icon: Presentation, badge: t.to_grade },
        { href: "/courses", label: T("কোর্স তালিকা", "Course catalogue"), desc: T("প্রকাশিত কোর্স", "Published courses"), icon: GraduationCap },
        { href: "/repertory", label: T("রেপার্টরি", "Repertory"), desc: T("রেফারেন্স", "Reference library"), icon: ListChecks },
      ]} />
      <Block title={T("আমার কোর্স", "My courses")} href="/teacher" empty={T("এখনো কোনো কোর্সে নিয়োগ পাননি। অ্যাডমিন কোর্সে আপনাকে যুক্ত করবেন।", "You are not assigned to a course yet. An admin will assign you.")}>
        {mine?.map((m: any) => <Row key={m.course_id} href={`/learn/${m.course_id}`} title={m.courses?.title} meta={T("কোর্স ক্লাসরুম খুলুন", "Open course classroom")} />)}</Block></>);
  }
  if (view === "admin" || view === "finance") {
    const { data: audit } = view === "admin" ? await supabase.from("audit_logs").select("id,action,table_name,created_at").order("id", { ascending: false }).limit(6) : { data: [] };
    const f = view === "admin" ? a : st.finance ?? {};
    body = (<>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat href="/admin/payments" label={T("পেমেন্ট যাচাই বাকি", "Payments to verify")} value={f.payments ?? 0} icon={Wallet} tone="danger" />
        {view === "admin" && <>
          <Stat href="/admin/admissions" label={T("ভর্তি আবেদন পর্যালোচনা", "Admissions to review")} value={a.admissions ?? 0} icon={GraduationCap} tone="warn" />
          <Stat href="/admin/applications" label={T("শিক্ষক/ডাক্তার আবেদন", "Teacher & doctor applications")} value={(a.teacher_apps ?? 0) + (a.doctor_apps ?? 0)} icon={Stethoscope} tone="warn" hint={`${a.doctor_apps ?? 0} ${T("ডাক্তার", "doctor")} · ${a.teacher_apps ?? 0} ${T("শিক্ষক", "teacher")}`} />
          <Stat href="/support" label={T("খোলা সাপোর্ট টিকিট", "Open support tickets")} value={a.tickets ?? 0} icon={LifeBuoy} tone="warn" />
          <Stat href="/admin" label={T("ডাক্তার নির্ধারণ বাকি কেস", "Unassigned cases")} value={a.unassigned_cases ?? 0} icon={ClipboardList} />
          <Stat href="/admin/analytics" label={T("মোট ব্যবহারকারী", "Total users")} value={a.users ?? 0} icon={Users} />
          <Stat href="/admin/courses" label={T("কোর্স", "Courses")} value={a.courses ?? 0} icon={BookOpen} />
          <Stat href="/admin/courses" label={T("মোট ভর্তি (এনরোল)", "Total enrolments")} value={a.enrollments ?? 0} icon={CheckCircle2} tone="good" /></>}
      </section>
      <Tiles title={view === "admin" ? T("প্রশাসন", "Administration") : T("ফাইন্যান্স", "Finance")} items={view === "admin" ? [
        { href: "/admin/courses", label: T("কোর্স", "Courses"), desc: T("কোর্স তৈরি ও ব্যবস্থাপনা", "Create and manage courses"), icon: GraduationCap },
        { href: "/admin/admissions", label: T("ভর্তি আবেদন", "Applications"), desc: T("আবেদন পর্যালোচনা ও এনরোল", "Review and enrol students"), icon: ClipboardCheck, badge: a.admissions },
        { href: "/admin/payments", label: T("পেমেন্ট যাচাই", "Payments"), desc: T("ভেরিফাই বা রিজেক্ট", "Verify or reject"), icon: Wallet, badge: a.payments },
        { href: "/admin/applications", label: T("আবেদন", "Applications"), desc: T("শিক্ষক ও ডাক্তার অনুমোদন", "Approve teachers & practitioners"), icon: Stethoscope, badge: (a.teacher_apps ?? 0) + (a.doctor_apps ?? 0) },
        { href: "/admin", label: T("কেস ও কনটেন্ট", "Cases & content"), desc: T("কেস অ্যাসাইন, নোটিশ, গ্রুপ", "Assign cases, notices, groups"), icon: ShieldCheck, badge: a.unassigned_cases },
        { href: "/admin/questions/bank", label: T("কেস প্রশ্নব্যাংক", "Case question bank"), desc: T("প্রশ্ন, শর্ত, সতর্কতা", "Questions, logic, alerts"), icon: ClipboardList },
        { href: "/admin/analytics", label: T("অ্যানালিটিক্স", "Analytics"), desc: T("পরিসংখ্যান ও অডিট লগ", "Stats and audit log"), icon: BarChart3 },
        { href: "/admin/settings", label: T("সেটিংস", "Settings"), desc: T("পেমেন্ট নম্বর, রিফান্ড", "Payment numbers, refunds"), icon: Settings },
        { href: "/support", label: T("সাপোর্ট", "Support"), desc: T("টিকিট", "Tickets"), icon: LifeBuoy, badge: a.tickets },
        ...(roles.includes("super_admin") ? [{ href: "/admin/staff", label: T("স্টাফ", "Staff"), desc: T("অ্যাডমিন ও দায়িত্ব", "Admins & duties"), icon: Users }] : []),
      ] : [{ href: "/admin/payments", label: T("পেমেন্ট যাচাই", "Payments"), desc: T("ভেরিফাই বা রিজেক্ট", "Verify or reject"), icon: Wallet, badge: f.payments }, { href: "/admin/settings", label: T("রিফান্ড ও সেটিংস", "Refunds & settings"), desc: T("রিফান্ড, পেমেন্ট নম্বর", "Refunds, payment numbers"), icon: CreditCard }]} />
      {view === "admin" && <Block title={T("সাম্প্রতিক কার্যক্রম (অডিট)", "Recent activity (audit)")} href="/admin/analytics" empty={T("কোনো লগ নেই।", "No log entries.")}>{audit?.map((l) => <Row key={l.id} href="/admin/analytics" title={l.action} meta={`${l.table_name} · ${new Date(l.created_at).toLocaleString()}`} />)}</Block>}</>);
  }

  return (
    <Shell wide>
      <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-teal-800 to-blue-950 p-5 text-white shadow-xl shadow-teal-950/20 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-teal-300/20 blur-3xl" />
        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0"><p className="text-sm text-teal-100/80">{T("স্বাগতম 👋", "Welcome back 👋")}</p><h1 className="mt-1 truncate text-2xl font-bold tracking-tight sm:text-3xl">{profile?.full_name ?? user.email}</h1>
            <p className="mt-1 flex flex-wrap gap-1.5">{avail.map((v) => <span key={v} className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">{label[v][bn ? 0 : 1]}</span>)}</p></div>
          <form action="/auth/signout" method="post" className="shrink-0"><SubmitButton className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-3.5 text-sm font-semibold backdrop-blur transition hover:bg-white/20">{T("লগআউট", "Logout")}</SubmitButton></form>
        </div>
      </div>
      {avail.length > 1 && <nav className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Dashboard view">{avail.map((v) => <Link key={v} href={`/dashboard?view=${v}`} className={`${v === view ? "btn" : "btn-outline"} btn-sm shrink-0`}>{label[v][bn ? 0 : 1]} {T("ড্যাশবোর্ড", "dashboard")}</Link>)}</nav>}
      {duty && <div className="card border-l-4 !border-l-teal-600 text-sm"><b className="block text-base">আপনার দায়িত্ব</b><p className="mt-1 whitespace-pre-line leading-relaxed">{duty.duties}</p></div>}
      {body}
      <Tiles items={[{ href: "/notifications", label: T("নোটিফিকেশন", "Notifications"), desc: T("আপনার আপডেট", "Updates for you"), icon: Bell }, { href: "/support", label: T("সাপোর্ট", "Support"), desc: T("টিকিট খুলুন", "Open a ticket"), icon: LifeBuoy }, { href: "/profile", label: T("প্রোফাইল", "Profile"), desc: T("আপনার তথ্য", "Your details"), icon: UserRound }]} />
      </div>
    </Shell>
  );
}
