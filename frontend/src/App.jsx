import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SplashScreen, { shouldShowSplash } from "./components/SplashScreen.jsx";
import MatchesHub from "./components/MatchesHub.jsx";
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
  { id: "feed", label: "Notes" },
  { id: "predict", label: "Over Call" },
  { id: "chat", label: "Wire" },
  { id: "ask", label: "Ask" },
];

const THEME_KEY = "krikbuzz_theme";
const HUB_POLL_MS = 6000;

function getInitialTheme() {
  if (typeof window === "undefined") return "dark";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : "dark";
  } catch {
    return "dark";
  }
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [showSplash, setShowSplash] = useState(() => shouldShowSplash());

  // Guaranteed flow: always start on the Matches Hub (selectedMatchId = null).
  const [selectedMatchId, setSelectedMatchId] = useState(null);

  const [auth, setAuth] = useState(() => getStoredAuth());
  const [authOpen, setAuthOpen] = useState(false);
  const [authReason, setAuthReason] = useState("");

  const [matches, setMatches] = useState([]);
  const [hubLoading, setHubLoading] = useState(true);
  const [hubError, setHubError] = useState("");

  const [scorecard, setScorecard] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  const [matchLoading, setMatchLoading] = useState(false);
  const [feedError, setFeedError] = useState("");
  const [isOfflineCached, setIsOfflineCached] = useState(false);
  const [cachedAt, setCachedAt] = useState(null);
  const [hydratedMatchId, setHydratedMatchId] = useState(null);
  const [hydratedSeq, setHydratedSeq] = useState(0);
  const [simulating, setSimulating] = useState(false);
  const [mobileTab, setMobileTab] = useState("feed");

  const tabRefs = useRef([]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors.
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  const openAuth = useCallback((reason = "") => {
    setAuthReason(reason);
    setAuthOpen(true);
  }, []);

  const activeMatch = useMemo(() => {
    if (!selectedMatchId) return null;
    return (
      matches.find((m) => m.id === selectedMatchId) ?? {
        id: selectedMatchId,
        title: selectedMatchId,
        teamA: "IND",
        teamB: "AUS",
        format: "T20",
        status: "live",
      }
    );
  }, [matches, selectedMatchId]);

  const refreshMatches = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setHubLoading(true);
      setHubError("");
    }
    try {
      const res = await api.getMatches();
      const list = res.matches ?? [];
      setMatches(list);
      setHubError("");
      setIsOfflineCached(false);
      setCachedAt(null);

      // Persist latest demo match snapshot for offline Hub viewing.
      const demo = list.find((m) => m.id === "demo");
      if (demo?.scorecard) {
        const existing = loadOfflineScorecard("demo");
        saveOfflineScorecard("demo", {
          match: demo,
          scorecard: demo.scorecard,
          balls: existing?.balls ?? [],
        });
      }
    } catch (err) {
      if (!silent) {
        setHubError(err.message || "Could not load matches.");
      }
      const cached = loadOfflineScorecard("demo");
      if (cached?.match) {
        setMatches((prev) =>
          prev.length > 0 ? prev : [{ ...cached.match, scorecard: cached.scorecard }]
        );
        setIsOfflineCached(true);
        setCachedAt(cached.cachedAt ?? null);
      }
    } finally {
      if (!silent) setHubLoading(false);
    }
  }, []);

  // Load Matches Hub on mount & keep live Hub scorecards refreshed while on Hub.
  useEffect(() => {
    void refreshMatches();
  }, [refreshMatches]);

  useEffect(() => {
    if (selectedMatchId !== null) return undefined;
    const id = window.setInterval(() => {
      if (navigator.onLine) {
        void refreshMatches({ silent: true });
      }
    }, HUB_POLL_MS);
    return () => window.clearInterval(id);
  }, [selectedMatchId, refreshMatches]);

  const refreshLeaderboard = useCallback(async () => {
    if (!selectedMatchId) return;
    try {
      const { leaderboard: rows } = await api.getLeaderboard(selectedMatchId);
      setLeaderboard(rows ?? []);
    } catch {
      // Keep current leaderboard if offline.
    }
  }, [selectedMatchId]);

  // Hydrate match desk when user opens a match card.
  useEffect(() => {
    if (!selectedMatchId) {
      setHydratedMatchId(null);
      return undefined;
    }

    let cancelled = false;

    async function hydrateMatch() {
      setMatchLoading(true);
      setFeedError("");

      const cached = loadOfflineScorecard(selectedMatchId);
      if (cached && !navigator.onLine) {
        setScorecard(cached.scorecard ?? null);
        setBalls(cached.balls ?? []);
        setCachedAt(cached.cachedAt ?? null);
        setIsOfflineCached(true);
        setMatchLoading(false);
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
        setFeedError(err.message || "Failed to load match data.");

        if (cached) {
          setScorecard(cached.scorecard ?? null);
          setBalls(cached.balls ?? []);
          setCachedAt(cached.cachedAt ?? null);
          setIsOfflineCached(true);
          setHydratedSeq(cached.scorecard?.lastSeq ?? 0);
        }
        setHydratedMatchId(selectedMatchId);
      } finally {
        if (!cancelled) setMatchLoading(false);
      }
    }

    void hydrateMatch();
    return () => {
      cancelled = true;
    };
  }, [selectedMatchId]);

  const handleBall = useCallback(
    (msg) => {
      const incoming = msg.ball;
      if (!incoming || !selectedMatchId) return;

      setIsOfflineCached(false);
      setFeedError("");

      setBalls((prev) => {
        const existsIdx = prev.findIndex((b) => b.seq === incoming.seq);
        let next;
        if (existsIdx >= 0) {
          next = prev.slice();
          next[existsIdx] = {
            ...incoming,
            commentary: incoming.commentary ?? prev[existsIdx].commentary,
          };
        } else {
          next = [...prev, incoming];
        }
        if (msg.scorecard) {
          saveOfflineScorecard(selectedMatchId, {
            match: activeMatch,
            scorecard: msg.scorecard,
            balls: next.slice(-30),
          });
        }
        return next;
      });

      if (msg.scorecard) {
        setScorecard(msg.scorecard);
        setMatches((prev) =>
          prev.map((m) =>
            m.id === incoming.matchId ? { ...m, scorecard: msg.scorecard } : m
          )
        );
      }
    },
    [selectedMatchId, activeMatch]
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

  const handleOpenMatch = useCallback((matchId) => {
    setHydratedMatchId(null);
    setBalls([]);
    setChatMessages([]);
    setLeaderboard([]);
    setScorecard(null);
    setMobileTab("feed");
    setSelectedMatchId(matchId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleBackToHub = useCallback(() => {
    setHydratedMatchId(null);
    setSelectedMatchId(null);
    void refreshMatches({ silent: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [refreshMatches]);

  const handleAuthSuccess = (token, user) => {
    saveAuth(token, user);
    setAuth({ token, user });
    setAuthReason("");
  };

  const handleLogout = () => {
    clearAuth();
    setAuth({ token: null, user: null });
  };

  const handleSimulateBall = async () => {
    if (!auth.user) {
      openAuth("use admin simulation controls");
      return;
    }
    if (!selectedMatchId) return;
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
    <div className="min-h-screen bg-carbon text-bone">
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}

      {selectedMatchId === null ? (
        <MatchesHub
          matches={matches}
          onOpenMatch={handleOpenMatch}
          onRefresh={() => void refreshMatches()}
          loading={hubLoading}
          error={hubError}
          isOfflineCached={isOfflineCached}
          cachedAt={cachedAt}
          user={auth.user}
          onOpenAuth={() => openAuth("")}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      ) : (
        <>
          <ScoreboardHeader
            matches={matches}
            selectedMatchId={selectedMatchId}
            onSelectMatch={handleOpenMatch}
            onBackToHub={handleBackToHub}
            activeMatch={activeMatch}
            scorecard={scorecard}
            wsStatus={wsStatus}
            isOfflineCached={isOfflineCached}
            cachedAt={cachedAt}
            user={auth.user}
            onOpenAuth={() => openAuth("")}
            onSimulateBall={handleSimulateBall}
            simulating={simulating}
            theme={theme}
            onToggleTheme={toggleTheme}
          />

          {/* Mobile section tabs */}
          <nav
            aria-label="Match Desk sections"
            className="border-b border-hairline bg-carbon px-4 lg:hidden"
          >
            <div role="tablist" className="grid grid-cols-4">
              {MOBILE_TABS.map((tab, idx) => {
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
                    className={`border-b-2 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider transition focus:outline-none ${
                      active
                        ? "border-crimson text-bone"
                        : "border-transparent text-bone/50 hover:text-bone/85"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Editorial Match Desk layout */}
          <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-7">
            <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:gap-0">
              {/* Primary column: Live Notes + Ask */}
              <div className="space-y-7 lg:col-span-7 lg:pr-7">
                <div className={mobileTab === "feed" ? "block" : "hidden lg:block"}>
                  <BallFeed balls={balls} loading={matchLoading} error={feedError} />
                </div>

                <div className={mobileTab === "ask" ? "block" : "hidden lg:block"}>
                  <AskMatchPanel matchId={selectedMatchId} />
                </div>
              </div>

              {/* Secondary rail: Over Call + Fan Wire */}
              <div className="space-y-7 lg:col-span-5 lg:border-l lg:border-hairline lg:pl-7">
                <div className={mobileTab === "predict" ? "block" : "hidden lg:block"}>
                  <PredictionsPanel
                    matchId={selectedMatchId}
                    scorecard={scorecard}
                    balls={balls}
                    leaderboard={leaderboard}
                    user={auth.user}
                    onOpenAuth={openAuth}
                    onRefreshLeaderboard={refreshLeaderboard}
                  />
                </div>

                <div className={mobileTab === "chat" ? "block" : "hidden lg:block"}>
                  <ChatPanel
                    matchId={selectedMatchId}
                    messages={chatMessages}
                    onMessageSent={handleChatMessage}
                    user={auth.user}
                    onOpenAuth={openAuth}
                  />
                </div>
              </div>
            </div>
          </main>
        </>
      )}

      <AuthModal
        isOpen={authOpen}
        onClose={() => {
          setAuthOpen(false);
          setAuthReason("");
        }}
        user={auth.user}
        promptReason={authReason}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
      />
    </div>
  );
}
