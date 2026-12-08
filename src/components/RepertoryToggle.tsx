"use client";
import { useEffect, useState } from "react";
import RepertorySearch from "@/components/RepertorySearch";
import RepertoryMM from "@/components/RepertoryMM";

export default function RepertoryToggle({ bn }: { bn: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => { try { setOn(localStorage.getItem("rep-mm") === "1"); } catch {} }, []);
  const flip = () => {
    setOn(!on);
    try { localStorage.setItem("rep-mm", on ? "0" : "1"); } catch {}
  };
  return (
    <>
      <button type="button" role="switch" aria-checked={on} onClick={flip} className="mb-3 flex items-center gap-3 text-sm font-semibold">
        <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-teal-700" : "bg-slate-300 dark:bg-slate-700"}`}>
          <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${on ? "translate-x-5" : ""}`} />
        </span>
        {bn ? "মেটেরিয়া মেডিকাসহ" : "With Materia Medica"}
      </button>
      {on ? <RepertoryMM bn={bn} /> : <RepertorySearch bn={bn} />}
    </>
  );
}
