"use client";
import { useFormStatus } from "react-dom";
import Spinner from "./Spinner";
export default function SubmitButton({ children, className = "btn", disabled, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return <button {...rest} disabled={pending || disabled} aria-busy={pending} className={className}>{pending && <Spinner />}{children}</button>;
}
