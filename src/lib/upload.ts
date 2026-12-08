const OK = ["application/pdf", "image/jpeg", "image/png"];
/** Returns {path} or {error}. Optional file: no file => {path:null}. */
export async function uploadCredential(supabase: any, userId: string, f: FormDataEntryValue | null): Promise<{ path: string | null; error?: string }> {
  if (!f || typeof f === "string" || !f.size) return { path: null };
  if (f.size > 5 * 1024 * 1024 || !OK.includes(f.type)) return { path: null, error: "Document must be PDF/JPG/PNG up to 5MB" };
  const ext = f.type === "application/pdf" ? "pdf" : f.type === "image/png" ? "png" : "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("credentials").upload(path, f, { contentType: f.type });
  return error ? { path: null, error: error.message } : { path };
}
