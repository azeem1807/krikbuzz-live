import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Send, ShieldAlert } from "lucide-react";
import { api } from "../lib/api.js";

export default function ChatPanel({ matchId, messages, onMessageSent, user, onOpenAuth }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [warning, setWarning] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth("post to Fan Wire");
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
          title: "Blocked by moderation",
          detail: err.reason || "Keep fan chat respectful.",
        });
      } else if (err.status === 429) {
        setWarning({
          status: 429,
          title: "Rate limit reached",
          detail: err.message || "Max 5 messages per 10 seconds.",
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
    <section aria-label="Fan Wire live chat">
      <div className="flex items-baseline justify-between border-b border-hairline pb-2.5">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-bone">
            Fan Wire
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone/50">
            Moderated
          </span>
        </div>
        <span className="font-mono text-[10px] tabular-nums text-bone/50">
          5 / 10s
        </span>
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="subtle-scroll mt-2 h-60 divide-y divide-hairline overflow-y-auto pr-1"
      >
        {messages.length === 0 ? (
          <p className="py-12 text-center text-xs text-bone/50">
            No messages yet. Start the discussion.
          </p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="py-2 text-xs leading-relaxed">
              <div className="flex items-baseline gap-2">
                <span
                  className={`font-semibold ${
                    msg.user?.role === "admin" ? "text-amber-flood" : "text-bone"
                  }`}
                >
                  {msg.user?.name ?? "Fan"}
                </span>
                {msg.user?.role === "admin" && (
                  <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-amber-flood">
                    Desk
                  </span>
                )}
                <span className="font-mono text-[10px] tabular-nums text-bone/45">
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="text-bone/80">{msg.text}</p>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {warning && (
        <div
          role="alert"
          className={`mt-2.5 flex items-start gap-2 border-l-4 bg-slate-rail px-3 py-2 text-xs ${
            warning.status === 422 ? "border-crimson text-bone" : "border-amber-flood text-bone"
          }`}
        >
          {warning.status === 422 ? (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-flood" />
          )}
          <div>
            <p className="font-semibold">
              {warning.title}
              {warning.status ? ` (HTTP ${warning.status})` : ""}
            </p>
            <p className="text-[11px] text-bone/75">{warning.detail}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-3 flex gap-2 border-t border-hairline pt-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={400}
            placeholder={user ? "Write a message..." : "Sign in to join Fan Wire..."}
            aria-label="Chat message"
            className="kb-input w-full px-3 py-2 pr-12 text-xs focus:border-bone/60 focus:outline-none"
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[9px] tabular-nums text-bone/45">
            {text.length}/400
          </span>
        </div>
        <button
          type="submit"
          disabled={sending || (Boolean(user) && !text.trim())}
          aria-label="Send chat message"
          className="kb-crimson-solid inline-flex shrink-0 items-center justify-center border px-3.5 py-2 transition hover:bg-[#B42318] disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus:ring-2 focus:ring-crimson"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
