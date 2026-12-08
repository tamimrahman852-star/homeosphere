// Encrypted offline mirror of the draft (AES-GCM, non-extractable key kept in IndexedDB).
// Server autosave is the source of truth; this only protects unsent edits (refresh, offline, crash).
import type { State } from "@/lib/caseEngine";
const DB = "homeosphere-case-drafts";
type Rec = { iv: ArrayBuffer; data: ArrayBuffer };
const open = () => new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const req = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function key(db: IDBDatabase): Promise<CryptoKey> {
  const got = await req(db.transaction("kv").objectStore("kv").get("key"));
  if (got) return got as CryptoKey;
  const k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await req(db.transaction("kv", "readwrite").objectStore("kv").put(k, "key"));
  return k;
}
const ok = () => typeof indexedDB !== "undefined" && typeof crypto !== "undefined" && !!crypto.subtle;
export type Local = { state: State; synced: boolean; at: number };

export async function saveLocal(user: string, caseId: string, v: Local) {
  if (!ok()) return;
  try {
    const db = await open(), k = await key(db), iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(JSON.stringify(v)));
    await req(db.transaction("kv", "readwrite").objectStore("kv").put({ iv: iv.buffer, data } as Rec, `${user}:${caseId}`));
  } catch { /* storage unavailable: server autosave still works */ }
}
export async function loadLocal(user: string, caseId: string): Promise<Local | null> {
  if (!ok()) return null;
  try {
    const db = await open(), rec = (await req(db.transaction("kv").objectStore("kv").get(`${user}:${caseId}`))) as Rec | undefined;
    if (!rec) return null;
    const out = await crypto.subtle.decrypt({ name: "AES-GCM", iv: rec.iv }, await key(db), rec.data);
    return JSON.parse(new TextDecoder().decode(out));
  } catch { return null; }
}
export async function clearLocal(user: string, caseId: string) {
  if (!ok()) return;
  try { const db = await open(); await req(db.transaction("kv", "readwrite").objectStore("kv").delete(`${user}:${caseId}`)); } catch {}
}
