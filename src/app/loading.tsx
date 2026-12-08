import Spinner from "@/components/Spinner";
export default function Loading() {
  return <div className="grid min-h-[60vh] place-items-center text-teal-700"><div className="flex flex-col items-center gap-3"><Spinner size={36} /><p className="text-sm text-slate-500">Loading… / লোড হচ্ছে…</p></div></div>;
}
