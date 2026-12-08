"use client";
import { useFormStatus } from "react-dom";
import Spinner from "./Spinner";
export default function SubmitButton({ children, className = "btn", disabled, onClick, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  // not using the disabled attribute while pending: a disabled submitter can lose its name/value in the form data
  return <button {...rest} disabled={disabled} aria-busy={pending} aria-disabled={pending || disabled} onClick={(e) => { if (pending) { e.preventDefault(); return; } onClick?.(e); }} className={`${className} ${pending ? "pointer-events-none opacity-70" : ""}`}>{pending && <Spinner />}{children}</button>;
}
