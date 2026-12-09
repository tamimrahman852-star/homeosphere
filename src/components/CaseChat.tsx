"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Send, Wifi, WifiOff } from "lucide-react";
import { browserClient } from "@/lib/supabase/client";

export type Msg = { id: string; author_id: string; author_role: "patient" | "doctor"; body: string; created_at: string; pending?: boolean; failed?: boolean };
const merge = (a: Msg[], b: Msg[]) => {
  const m = new Map<string, Msg>(); for (const x of [...a, ...b]) { const old = m.get(x.id); m.set(x.id, old && !x.pending ? { ...old, ...x, pending: false, failed: false } : x); }
  return [...m.values()].sort((x, y) => +new Date(x.created_at) - +new Date(y.created_at));
};

/** Live doctor<->patient chat. Supabase Realtime (INSERT events, filtered by RLS) + typing/presence + polling fallback. */
export default function CaseChat({ caseId, meId, myRole, otherName, initial, bn, height = "h-[420px]" }: {
  caseId: string; meId: string; myRole: "patient" | "doctor"; otherName: string; initial: Msg[]; bn: boolean; height?: string;
}) {
  const T = (b: string, e: string) => (bn ? b : e);
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [live, setLive] = useState(false);
  const [online, setOnline] = useState(false);
  const [typing, setTyping] = useState(false);
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null), stick = useRef(true), lastRead = useRef(0), typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), lastTypingSent = useRef(0);
  const chan = useRef<ReturnType<ReturnType<typeof browserClient>["channel"]> | null>(null);
  const msgsRef = useRef(msgs); msgsRef.current = msgs;

  const markRead = useCallback(() => {
    if (document.visibilityState !== "visible" || Date.now() - lastRead.current < 2000) return;
    lastRead.current = Date.now();
    browserClient().rpc("mark_case_read", { p_case: caseId }).then(() => {});
  }, [caseId]);

  const pull = useCallback(async () => {
    const last = msgsRef.current.filter((m) => !m.pending).at(-1)?.created_at;
    let q = browserClient().from("case_messages").select("id,author_id,author_role,body,created_at").eq("case_id", caseId).order("created_at");
    if (last) q = q.gt("created_at", last);
    const { data } = await q;
    if (data?.length) { setMsgs((p) => merge(p, data as Msg[])); markRead(); }
  }, [caseId, markRead]);

  useEffect(() => {
    const sb = browserClient();
    const ch = sb.channel(`chat:${caseId}`, { config: { presence: { key: meId }, broadcast: { self: false } } });
    chan.current = ch;
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "case_messages", filter: `case_id=eq.${caseId}` }, (p) => {
      const m = p.new as Msg; setMsgs((prev) => merge(prev, [m])); if (m.author_id !== meId) { setTyping(false); markRead(); }
    })
      .on("broadcast", { event: "typing" }, (p) => { if (p.payload?.uid !== meId) { setTyping(true); clearTimeout(typingTimer.current); typingTimer.current = setTimeout(() => setTyping(false), 3000); } })
      .on("presence", { event: "sync" }, () => setOnline(Object.keys(ch.presenceState()).some((k) => k !== meId)))
      .subscribe((s) => { setLive(s === "SUBSCRIBED"); if (s === "SUBSCRIBED") { ch.track({ at: Date.now() }); pull(); } });
    const poll = setInterval(() => { if (document.visibilityState === "visible") pull(); }, 10000);
    const vis = () => { if (document.visibilityState === "visible") { pull(); markRead(); } };
    document.addEventListener("visibilitychange", vis); window.addEventListener("online", vis);
    markRead();
    return () => { clearInterval(poll); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", vis); sb.removeChannel(ch); };
  }, [caseId, meId, pull, markRead]);

  useEffect(() => { const el = box.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [msgs, typing]);

  const send = async (retry?: Msg) => {
    const body = (retry?.body ?? text).trim().slice(0, 4000);
    if (!body) return;
    setErr("");
    const tmp: Msg = retry ? { ...retry, pending: true, failed: false } : { id: `tmp-${crypto.randomUUID()}`, author_id: meId, author_role: myRole, body, created_at: new Date().toISOString(), pending: true };
    setMsgs((p) => merge(p.filter((m) => m.id !== tmp.id), [tmp]));
    if (!retry) setText("");
    stick.current = true;
    const { data, error } = await browserClient().from("case_messages").insert({ case_id: caseId, author_id: meId, author_role: myRole, body }).select("id,author_id,author_role,body,created_at").single();
    if (error || !data) { setMsgs((p) => p.map((m) => (m.id === tmp.id ? { ...m, pending: false, failed: true } : m))); setErr(T("পাঠানো যায়নি। আবার চেষ্টা করুন।", "Could not send. Tap the message to retry.")); return; }
    setMsgs((p) => merge(p.filter((m) => m.id !== tmp.id), [data as Msg]));
  };
  const onType = (v: string) => {
    setText(v);
    if (Date.now() - lastTypingSent.current > 1500) { lastTypingSent.current = Date.now(); chan.current?.send({ type: "broadcast", event: "typing", payload: { uid: meId } }); }
  };
  const day = (s: string) => new Date(s).toLocaleDateString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short" });

  return (
    <div className="flex flex-col">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <b className="truncate text-sm">{otherName}</b>
        <span className={`inline-flex items-center gap-1 ${live ? "text-green-600" : "text-amber-600"}`}>{live ? <Wifi size={13} /> : <WifiOff size={13} />}{online ? T("অনলাইন", "Online") : live ? T("সংযুক্ত", "Connected") : T("সংযোগ হচ্ছে…", "Connecting…")}</span>
      </div>
      <div ref={box} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }} className={`${height} space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/40`} role="log" aria-live="polite">
        {!msgs.length && <p className="muted py-8 text-center text-sm">{T("কথোপকথন শুরু করুন।", "Start the conversation.")}</p>}
        {msgs.map((m, i) => {
          const mine = m.author_id === meId, showDay = i === 0 || day(msgs[i - 1].created_at) !== day(m.created_at);
          return (
            <div key={m.id}>
              {showDay && <p className="my-2 text-center text-[11px] text-slate-400">{day(m.created_at)}</p>}
              <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <button type="button" disabled={!m.failed} onClick={() => m.failed && send(m)} className={`max-w-[82%] rounded-2xl px-3 py-2 text-left text-sm shadow-sm ${mine ? "rounded-br-sm bg-teal-600 text-white" : "rounded-bl-sm border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"} ${m.failed ? "ring-2 ring-red-500" : ""}`}>
                  <span className="whitespace-pre-wrap break-words">{m.body}</span>
                  <span className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-teal-100" : "text-slate-400"}`}>{m.pending ? <Loader2 size={10} className="animate-spin" /> : null}{m.failed ? T("ব্যর্থ · আবার চাপুন", "failed · tap to retry") : new Date(m.created_at).toLocaleTimeString(bn ? "bn-BD" : "en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
                </button>
              </div>
            </div>
          );
        })}
        {typing && <p className="text-xs italic text-slate-500">{otherName} {T("লিখছেন…", "is typing…")}</p>}
      </div>
      {err && <p className="mt-1 text-xs text-red-600" role="alert">{err}</p>}
      <div className="mt-2 flex items-end gap-2">
        <textarea value={text} onChange={(e) => onType(e.target.value)} rows={2} maxLength={4000} placeholder={T("বার্তা লিখুন…", "Type a message…")} className="field flex-1 resize-none"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(min-width: 640px)").matches) { e.preventDefault(); send(); } }} aria-label={T("বার্তা", "Message")} />
        <button className="btn !px-3.5" onClick={() => send()} disabled={!text.trim()} aria-label={T("পাঠান", "Send")}><Send size={18} /></button>
      </div>
      <p className="muted mt-1 text-[11px]">{T("এটি রোগ নির্ণয় বা ওষুধের পরামর্শ নয়। জরুরি অবস্থায় ৯৯৯।", "Chat is not a diagnosis or prescription. In an emergency call 999.")}</p>
    </div>
  );
}
