import Link from "next/link";
import { cookies } from "next/headers";
import { config } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { Frame } from "@/components/Shell";
export const dynamic = "force-dynamic";
const F: [string, string, string, string, string, string][] = [
  ["🩺", "Structured case-taking", "কেস টেকিং", "A guided, conditional questionnaire that saves drafts and helps clinicians review your history clearly.", "গাইডেড প্রশ্নমালা, ড্রাফট সেভ ও চিকিৎসকের রিভিউয়ের জন্য গুছানো তথ্য।", "/cases/new"],
  ["🎓", "Colleges & courses", "কলেজ ও কোর্স", "Browse homeopathy colleges, apply for courses and pay through trusted local methods.", "কলেজ ডিরেক্টরি, কোর্সে আবেদন এবং বিকাশ/নগদ/ব্যাংকে পেমেন্ট।", "/courses"],
  ["📚", "Learning (LMS)", "অনলাইন ক্লাস", "Lessons, assignments, exams and certificates, all in one place for enrolled students.", "লেসন, অ্যাসাইনমেন্ট, পরীক্ষা ও সার্টিফিকেট এক জায়গায়।", "/learn"],
  ["👩‍⚕️", "Verified practitioners", "যাচাইকৃত চিকিৎসক", "Find practitioners whose credentials were reviewed by our team and request appointments.", "যাচাইকৃত চিকিৎসক খুঁজুন ও অ্যাপয়েন্টমেন্টের অনুরোধ করুন।", "/practitioners"],
  ["🔒", "Private & secure", "নিরাপদ ও গোপনীয়", "Your records are protected with row-level security and private document storage.", "রো-লেভেল সিকিউরিটি ও প্রাইভেট ডকুমেন্ট স্টোরেজে আপনার তথ্য সুরক্ষিত।", "/privacy"],
  ["📢", "Notices & updates", "নোটিশ", "Stay informed with the latest college notices and platform announcements.", "কলেজ নোটিশ ও প্ল্যাটফর্মের সর্বশেষ আপডেট।", "/notices"],
];
export default async function Home() {
  const bn = (await cookies()).get("lang")?.value !== "en";
  const s = await createClient();
  const { data } = await s.from("website_settings").select("key,value");
  const g = (k: string, d = "") => data?.find((x) => x.key === k)?.value || d;
  const { data: notices } = await s.from("notices").select("id,title").eq("is_published", true).order("created_at", { ascending: false }).limit(3);
  return (
    <Frame wide>
      <section className="hero fade-up">
        <span className="badge !bg-white/15 !text-white">{bn ? "হোমিওপ্যাথি স্বাস্থ্যসেবা ও শিক্ষা" : "Homeopathy care & education"}</span>
        <h1 className="mt-5 max-w-3xl">{g("hero_title", config.appName)}</h1>
        <p className="mt-4 max-w-2xl text-base text-white/85 sm:text-lg">{g("hero_subtitle", bn ? "আধুনিক, নিরাপদ ও সহজ ডিজিটাল প্ল্যাটফর্মে স্বাস্থ্যসেবা ও শিক্ষা।" : "Healthcare and learning on a modern, secure and simple digital platform.")}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link className="btn !bg-white !text-[#064e43] hover:!brightness-95" href="/register">{bn ? "শুরু করুন" : "Get started"}</Link>
          <Link className="btn border-white/40 text-white hover:bg-white/10" href="/login">{bn ? "লগইন" : "Login"}</Link>
          <Link className="btn border-white/40 text-white hover:bg-white/10" href="/courses">{bn ? "কোর্স দেখুন" : "Explore courses"}</Link>
        </div>
      </section>

      <section className="mt-14">
        <p className="eyebrow">{bn ? "আমাদের সেবা" : "What you can do"}</p>
        <h2 className="mt-2 !text-2xl sm:!text-3xl">{bn ? "সবকিছু এক প্ল্যাটফর্মে" : "Everything in one platform"}</h2>
        <div className="grid-auto mt-6">
          {F.map(([ic, t, tb, d, db, h]) => (
            <Link key={h} href={h} className="card card-hover block">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-xl">{ic}</span>
              <h3 className="mt-4 text-lg font-semibold">{bn ? tb : t}</h3>
              <p className="muted mt-1.5 text-sm">{bn ? db : d}</p>
            </Link>
          ))}
        </div>
      </section>

      {!!notices?.length && (
        <section className="mt-14">
          <div className="flex items-end justify-between"><h2 className="!text-2xl">{bn ? "সর্বশেষ নোটিশ" : "Latest notices"}</h2><Link href="/notices" className="link text-sm">{bn ? "সব দেখুন" : "View all"} →</Link></div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">{notices.map((n) => <li key={n.id} className="card text-sm font-medium">{n.title}</li>)}</ul>
        </section>
      )}

      <p className="alert alert-ok mt-14 text-sm">
        <b>{bn ? "চিকিৎসা দাবিত্যাগ:" : "Medical disclaimer:"}</b> {bn ? "এই প্ল্যাটফর্ম চিকিৎসকের রিভিউয়ের জন্য তথ্য সংগ্রহ করে। এটি রোগ নির্ণয় বা প্রেসক্রিপশন দেয় না।" : "this platform collects structured information for clinician review. It does not diagnose or prescribe."} <Link className="link" href="/disclaimer">{bn ? "বিস্তারিত" : "Read more"}</Link>
      </p>
    </Frame>
  );
}
