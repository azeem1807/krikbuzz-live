import { useEffect, useRef, useState } from "react";
import { AlertTriangle, MessageSquare, Send, ShieldAlert } from "lucide-react";
import { api } from "../lib/api.js";

export default function ChatPanel({ matchId, messages, onMessageSent, user, onOpenAuth }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [warning, setWarning] = useState(null); // { status, title, detail }
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    setWarning(null);
    try {
      const { message } = await api.sendChat(matchId, trimmed);
      setText("");
      onMessageSent?.(message);
    } catch (err) {
      if (err.status === 422) {
        setWarning({
          status: 422,
          title: "Message blocked by AI moderation",
          detail: err.reason || "Please keep fan chat respectful.",
        });
      } else if (err.status === 429) {
        setWarning({
          status: 429,
          title: "Rate limit reached",
          detail: err.message || "Max 5 messages per 10 seconds. Please wait a moment.",
        });
      } else {
        setWarning({
          status: err.status || 0,
          title: "Could not send message",
          detail: err.message,
        });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label="Live fan chat"
      className="card-surface flex flex-col rounded-2xl p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-accent" />
          <h2 className="text-sm font-semibold text-white">Fan Chat</h2>
        </div>
        <span className="font-mono text-[10px] text-slate-500">AI moderated</span>
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="subtle-scroll h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-800/80 bg-obsidian/60 p-3"
      >
        {messages.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-500">
            Be the first fan to cheer on the match!
          </p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="text-xs leading-relaxed">
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`font-semibold ${
                    msg.user?.role === "admin"
                      ? "text-indigo-300"
                      : "text-emerald-accent"
                  }`}
                >
                  {msg.user?.name ?? "Fan"}
                </span>
                {msg.user?.role === "admin" && (
                  <span className="rounded bg-indigo-accent/20 px-1 py-0.5 font-mono text-[9px] uppercase text-indigo-300">
                    admin
                  </span>
                )}
                <span className="font-mono text-[10px] text-slate-600">
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="text-slate-200">{msg.text}</p>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {warning && (
        <div
          role="alert"
          className={`mt-2.5 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
            warning.status === 422
              ? "border-rose-500/35 bg-rose-500/10 text-rose-200"
              : "border-amber-500/35 bg-amber-500/10 text-amber-200"
          }`}
        >
          {warning.status === 422 ? (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          )}
          <div>
            <p className="font-semibold">
              {warning.title}
              {warning.status ? ` (HTTP ${warning.status})` : ""}
            </p>
            <p className="text-[11px] opacity-90">{warning.detail}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={400}
            placeholder={user ? "Say something about the match..." : "Sign in to chat..."}
            aria-label="Chat message"
            className="w-full rounded-xl border border-slate-700/80 bg-obsidian px-3 py-2 pr-12 text-xs text-white placeholder-slate-500 focus:border-emerald-accent focus:outline-none focus:ring-1 focus:ring-emerald-accent"
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[9px] text-slate-500">
            {text.length}/400
          </span>
        </div>
        <button
          type="submit"
          disabled={sending || (Boolean(user) && !text.trim())}
          aria-label="Send chat message"
          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-accent px-3.5 py-2 text-obsidian transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-emerald-accent"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
