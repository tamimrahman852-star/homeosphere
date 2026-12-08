import { cookies } from "next/headers";
import { redirect } from "next/navigation";
export type FlashType = "success" | "error" | "info";
export async function flash(type: FlashType, message: string) {
  (await cookies()).set("flash", encodeURIComponent(JSON.stringify({ type, message })), { path: "/", maxAge: 60, sameSite: "lax" });
}
/** Flash a result message, then redirect. error => red message, otherwise green. */
export async function finish(path: string, error: { message: string } | null | undefined, ok: string): Promise<never> {
  await flash(error ? "error" : "success", error ? error.message : ok);
  redirect(path);
}
