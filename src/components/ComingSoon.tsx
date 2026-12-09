import Link from "next/link";
import { cookies } from "next/headers";
import { Building2, Hourglass } from "lucide-react";
import { Shell } from "@/components/Shell";

export default async function ComingSoon({ what }: { what: "colleges" | "college" }) {
  const bn = (await cookies()).get("lang")?.value !== "en";
  const T = (b: string, e: string) => (bn ? b : e);
  return (
    <Shell title={what === "college" ? T("কলেজ অ্যাডমিন", "College admin") : T("কলেজ ভর্তি", "College admissions")}>
      <div className="card mx-auto max-w-xl py-10 text-center">
        <span className="icon-chip mx-auto mb-4 !h-14 !w-14"><Building2 size={28} /></span>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:ring-amber-800"><Hourglass size={14} />{T("শীঘ্রই আসছে", "Coming soon")}</p>
        <h2 className="mt-4 text-xl font-bold">{T("কলেজ তালিকা ও ভর্তি সুবিধা আসছে", "College listings and admissions are on the way")}</h2>
        <p className="muted mx-auto mt-2 max-w-md text-sm leading-relaxed">{T("আমরা যাচাইকৃত তথ্যসহ কলেজ ডিরেক্টরি ও অনলাইন ভর্তি প্রস্তুত করছি। আপাতত আপনি কোর্সে ভর্তি হতে পারেন।", "We are preparing a verified college directory and online admissions. Meanwhile you can enrol in our courses.")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2"><Link href="/courses" className="btn">{T("কোর্স দেখুন", "Browse courses")}</Link><Link href="/notices" className="btn-outline">{T("নোটিশ", "Notices")}</Link></div>
      </div>
    </Shell>
  );
}
