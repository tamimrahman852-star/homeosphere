"use client";
import { useState } from "react";
export default function PayOnline({ invoice }: { invoice: string }) {
  const [msg, setMsg] = useState("");
  return (<div className="mt-3"><button className="btn-outline w-full sm:w-auto" onClick={async () => {
    const r = await fetch("/api/pay/init", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ invoice }) });
    const j = await r.json(); if (j.url) window.location.href = j.url; else setMsg(j.error ?? "Failed");
  }}>Pay online (SSLCommerz)</button>{msg && <span className="ml-2 text-xs text-red-600">{msg}</span>}</div>);
}
