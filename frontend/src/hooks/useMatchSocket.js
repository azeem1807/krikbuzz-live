import { useEffect, useRef, useState } from "react";
import { API_URL } from "../lib/api.js";

function deriveWsUrl() {
  const explicit = import.meta.env.VITE_WS_URL?.trim();
  if (explicit) {
    const cleaned = explicit.replace(/\/+$/, "");
    return cleaned.endsWith("/ws") ? cleaned : `${cleaned}/ws`;
  }

  const parsed = new URL(API_URL);
  parsed.protocol = parsed.protocol === "https:" ? "wss:" : "ws:";
  parsed.pathname = "/ws";
  parsed.search = "";
  parsed.hash = "";
  return parsed.toString();
}

const MAX_BACKOFF_MS = 15_000;
const INITIAL_BACKOFF_MS = 1_000;

export function useMatchSocket({
  matchId,
  initialSince = 0,
  onBall,
  onCommentary,
  onChat,
  onLeaderboard,
}) {
  const [status, setStatus] = useState(
    typeof navigator !== "undefined" && !navigator.onLine
      ? "offline"
      : "connecting"
  );
  const [lastSeq, setLastSeq] = useState(initialSince);

  const lastSeqRef = useRef(initialSince);
  const handlersRef = useRef({ onBall, onCommentary, onChat, onLeaderboard });

  useEffect(() => {
    handlersRef.current = { onBall, onCommentary, onChat, onLeaderboard };
  }, [onBall, onCommentary, onChat, onLeaderboard]);

  useEffect(() => {
    lastSeqRef.current = initialSince;
    setLastSeq(initialSince);
  }, [matchId]);

  useEffect(() => {
    if (initialSince > lastSeqRef.current) {
      lastSeqRef.current = initialSince;
      setLastSeq(initialSince);
    }
  }, [initialSince]);

  useEffect(() => {
    if (!matchId) return undefined;

    let socket = null;
    let reconnectTimer = null;
    let retryAttempt = 0;
    let unmounted = false;

    const clearTimer = () => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (unmounted) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setStatus("offline");
        return;
      }

      setStatus("reconnecting");
      const base = Math.min(
        MAX_BACKOFF_MS,
        INITIAL_BACKOFF_MS * 2 ** retryAttempt
      );
      const jitter = Math.floor(Math.random() * 400);
      retryAttempt += 1;

      clearTimer();
      reconnectTimer = setTimeout(connect, base + jitter);
    };

    const connect = () => {
      if (unmounted) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setStatus("offline");
        return;
      }

      clearTimer();
      const wsBase = deriveWsUrl();
      const url = `${wsBase}?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(lastSeqRef.current)}`;

      setStatus(retryAttempt === 0 ? "connecting" : "reconnecting");

      try {
        socket = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        if (unmounted) {
          socket?.close();
          return;
        }
        retryAttempt = 0;
        setStatus("live");
      };

      socket.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg?.type === "ball" && Number.isInteger(msg.seq)) {
          // Never regress lastSeq on duplicate or out-of-order replay frames.
          if (msg.seq > lastSeqRef.current) {
            lastSeqRef.current = msg.seq;
            setLastSeq(msg.seq);
          }
          handlersRef.current.onBall?.(msg);
        } else if (msg?.type === "commentary") {
          handlersRef.current.onCommentary?.(msg);
        } else if (msg?.type === "chat") {
          handlersRef.current.onChat?.(msg);
        } else if (msg?.type === "leaderboard") {
          handlersRef.current.onLeaderboard?.(msg);
        }
      };

      socket.onerror = () => {
        // onclose handles backoff reconnection.
      };

      socket.onclose = () => {
        if (unmounted) return;
        scheduleReconnect();
      };
    };

    const handleOnline = () => {
      if (unmounted) return;
      retryAttempt = 0;
      connect();
    };

    const handleOffline = () => {
      if (unmounted) return;
      clearTimer();
      setStatus("offline");
      socket?.close();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    connect();

    return () => {
      unmounted = true;
      clearTimer();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      socket?.close();
    };
  }, [matchId]);

  return { status, lastSeq };
}
