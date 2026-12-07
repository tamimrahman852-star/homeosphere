import { config } from "@/lib/config";
export default function Home() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-3xl font-semibold text-brand">{config.appName}</h1>
      <p className="mt-3">Homeopathy case-taking and DHMS education platform (early scaffold).</p>
      <div className="mt-4 flex gap-3"><a className="rounded bg-brand px-4 py-2 text-white" href="/login">Login</a><a className="rounded border px-4 py-2" href="/register">Register</a></div>
      <p className="mt-6 rounded-lg border p-4 text-sm">
        Medical disclaimer: this platform collects structured information for clinician review. It does not diagnose or prescribe.
      </p>
    </main>
  );
}
