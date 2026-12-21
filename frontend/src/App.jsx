import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Bot, MessageSquare, Target } from "lucide-react";
import AuthModal from "./components/AuthModal.jsx";
import ScoreboardHeader from "./components/ScoreboardHeader.jsx";
import BallFeed from "./components/BallFeed.jsx";
import PredictionsPanel from "./components/PredictionsPanel.jsx";
import ChatPanel from "./components/ChatPanel.jsx";
import AskMatchPanel from "./components/AskMatchPanel.jsx";
import {
  api,
  clearAuth,
  getStoredAuth,
  loadOfflineScorecard,
  saveAuth,
  saveOfflineScorecard,
} from "./lib/api.js";
import { useMatchSocket } from "./hooks/useMatchSocket.js";

const MOBILE_TABS = [
  { id: "feed", label: "Feed", icon: Activity },
  { id: "predict", label: "Predict", icon: Target },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "ask", label: "Ask AI", icon: Bot },
];

export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [authOpen, setAuthOpen] = useState(false);

  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState("demo");
  const [scorecard, setScorecard] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  const [loading, setLoading] = useState(true);
  const [feedError, setFeedError] = useState("");
  const [isOfflineCached, setIsOfflineCached] = useState(false);
  const [cachedAt, setCachedAt] = useState(null);
  const [hydratedMatchId, setHydratedMatchId] = useState(null);
  const [hydratedSeq, setHydratedSeq] = useState(0);
  const [simulating, setSimulating] = useState(false);
  const [mobileTab, setMobileTab] = useState("feed");

  const tabRefs = useRef([]);

  const activeMatch = useMemo(
    () =>
      matches.find((m) => m.id === selectedMatchId) ?? {
        id: selectedMatchId,
        title: "India vs Australia — Live Demo",
        teamA: "IND",
        teamB: "AUS",
        format: "T20",
        status: "live",
      },
    [matches, selectedMatchId]
  );

  const refreshLeaderboard = useCallback(async () => {
    try {
      const { leaderboard: rows } = await api.getLeaderboard(selectedMatchId);
      setLeaderboard(rows ?? []);
    } catch {
      // Keep current leaderboard if offline.
    }
  }, [selectedMatchId]);

  // Initial REST hydration with offline cached scorecard fallback.
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      setLoading(true);
      setFeedError("");

      // Pre-load offline snapshot immediately so fans offline see the last scorecard fast.
      const cached = loadOfflineScorecard(selectedMatchId);
      if (cached && !navigator.onLine) {
        setScorecard(cached.scorecard ?? null);
        setBalls(cached.balls ?? []);
        setCachedAt(cached.cachedAt ?? null);
        setIsOfflineCached(true);
        setLoading(false);
        setHydratedSeq(cached.scorecard?.lastSeq ?? 0);
        setHydratedMatchId(selectedMatchId);
        return;
      }

      try {
        const [matchesRes, ballsRes, chatRes, lbRes] = await Promise.all([
          api.getMatches(),
          api.getBalls(selectedMatchId),
          api.getChat(selectedMatchId, 50),
          api.getLeaderboard(selectedMatchId),
        ]);

        if (cancelled) return;

        const matchList = matchesRes.matches ?? [];
        setMatches(matchList);

        const currentMatch = matchList.find((m) => m.id === selectedMatchId);
        const initialBalls = ballsRes.balls ?? [];
        const initialCard = currentMatch?.scorecard ?? null;
        const maxSeq =
          initialBalls.length > 0
            ? initialBalls[initialBalls.length - 1].seq
            : (initialCard?.lastSeq ?? 0);

        setScorecard(initialCard);
        setBalls(initialBalls);
        setChatMessages(chatRes.messages ?? []);
        setLeaderboard(lbRes.leaderboard ?? []);
        setIsOfflineCached(false);
        setCachedAt(null);
        setHydratedSeq(maxSeq);
        setHydratedMatchId(selectedMatchId);

        if (initialCard) {
          saveOfflineScorecard(selectedMatchId, {
            match: currentMatch,
            scorecard: initialCard,
            balls: initialBalls.slice(-30),
          });
        }
      } catch (err) {
        if (cancelled) return;
        setFeedError(err.message || "Failed to load live match data.");

        if (cached) {
          setScorecard(cached.scorecard ?? null);
          setBalls(cached.balls ?? []);
          setCachedAt(cached.cachedAt ?? null);
          setIsOfflineCached(true);
          setHydratedSeq(cached.scorecard?.lastSeq ?? 0);
        }
        setHydratedMatchId(selectedMatchId);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [selectedMatchId]);

  const handleBall = useCallback(
    (msg) => {
      const incoming = msg.ball;
      if (!incoming) return;

      setIsOfflineCached(false);
      setFeedError("");

      setBalls((prev) => {
        const existsIdx = prev.findIndex((b) => b.seq === incoming.seq);
        let next;
        if (existsIdx >= 0) {
          next = prev.slice();
          // Preserve async commentary if we already received it before a replay frame.
          next[existsIdx] = {
            ...incoming,
            commentary: incoming.commentary ?? prev[existsIdx].commentary,
          };
        } else {
          next = [...prev, incoming];
        }
        if (msg.scorecard) {
          saveOfflineScorecard(selectedMatchId, {
            scorecard: msg.scorecard,
            balls: next.slice(-30),
          });
        }
        return next;
      });

      if (msg.scorecard) {
        setScorecard(msg.scorecard);
      }
    },
    [selectedMatchId]
  );

  const handleCommentary = useCallback((msg) => {
    if (!Number.isInteger(msg.seq) || !msg.commentary) return;
    setBalls((prev) =>
      prev.map((b) =>
        b.seq === msg.seq ? { ...b, commentary: msg.commentary } : b
      )
    );
  }, []);

  const handleChatMessage = useCallback((msg) => {
    const message = msg?.message ?? msg;
    if (!message?.id) return;
    setChatMessages((prev) =>
      prev.some((m) => m.id === message.id) ? prev : [...prev, message]
    );
  }, []);

  const { status: wsStatus } = useMatchSocket({
    matchId: hydratedMatchId,
    initialSince: hydratedSeq,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChatMessage,
    onLeaderboard: refreshLeaderboard,
  });

  const handleAuthSuccess = (token, user) => {
    saveAuth(token, user);
    setAuth({ token, user });
  };

  const handleLogout = () => {
    clearAuth();
    setAuth({ token: null, user: null });
  };

  const handleSimulateBall = async () => {
    setSimulating(true);
    setFeedError("");
    try {
      await api.simulateBall(selectedMatchId, {});
    } catch (err) {
      setFeedError(err.message || "Failed to simulate ball");
    } finally {
      setSimulating(false);
    }
  };

  const handleTabKeyDown = (e, index) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = (index + 1) % MOBILE_TABS.length;
      setMobileTab(MOBILE_TABS[next].id);
      tabRefs.current[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const next = (index - 1 + MOBILE_TABS.length) % MOBILE_TABS.length;
      setMobileTab(MOBILE_TABS[next].id);
      tabRefs.current[next]?.focus();
    }
  };

  return (
    <div className="min-h-screen bg-obsidian text-slate-100">
      <ScoreboardHeader
        matches={matches}
        selectedMatchId={selectedMatchId}
        onSelectMatch={(id) => {
          setHydratedMatchId(null);
          setSelectedMatchId(id);
        }}
        activeMatch={activeMatch}
        scorecard={scorecard}
        wsStatus={wsStatus}
        isOfflineCached={isOfflineCached}
        cachedAt={cachedAt}
        user={auth.user}
        onOpenAuth={() => setAuthOpen(true)}
        onSimulateBall={handleSimulateBall}
        simulating={simulating}
      />

      {/* Mobile tab bar */}
      <nav
        aria-label="Match centre sections"
        className="border-b border-slate-800/80 bg-obsidian/95 px-4 py-2 backdrop-blur lg:hidden"
      >
        <div role="tablist" className="grid grid-cols-4 gap-1 rounded-xl bg-surface p-1">
          {MOBILE_TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const active = mobileTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => setMobileTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-emerald-accent ${
                  active
                    ? "bg-emerald-accent/15 text-emerald-accent ring-1 ring-emerald-accent/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main dashboard */}
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left column: Feed + Ask AI */}
          <div className="space-y-5 lg:col-span-7">
            <div className={mobileTab === "feed" ? "block" : "hidden lg:block"}>
              <BallFeed balls={balls} loading={loading} error={feedError} />
            </div>

            <div className={mobileTab === "ask" ? "block" : "hidden lg:block"}>
              <AskMatchPanel matchId={selectedMatchId} />
            </div>
          </div>

          {/* Right column: Predict + Chat */}
          <div className="space-y-5 lg:col-span-5">
            <div className={mobileTab === "predict" ? "block" : "hidden lg:block"}>
              <PredictionsPanel
                matchId={selectedMatchId}
                scorecard={scorecard}
                balls={balls}
                leaderboard={leaderboard}
                user={auth.user}
                onOpenAuth={() => setAuthOpen(true)}
                onRefreshLeaderboard={refreshLeaderboard}
              />
            </div>

            <div className={mobileTab === "chat" ? "block" : "hidden lg:block"}>
              <ChatPanel
                matchId={selectedMatchId}
                messages={chatMessages}
                onMessageSent={handleChatMessage}
                user={auth.user}
                onOpenAuth={() => setAuthOpen(true)}
              />
            </div>
          </div>
        </div>
      </main>

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        user={auth.user}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
      />
    </div>
  );
}
