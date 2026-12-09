"use client";
import { createBrowserClient } from "@supabase/ssr";
let c: ReturnType<typeof createBrowserClient> | null = null;
export function browserClient() {
  c ??= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!);
  return c;
}
