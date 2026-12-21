import {
  ArrowLeft,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  User,
  WifiOff,
  Zap,
} from "lucide-react";
import TeamLogo from "./TeamLogo.jsx";

const STATUS_META = {
  live: {
    label: "Live",
    dot: "bg-crimson animate-pulse",
    text: "text-crimson",
  },
  connecting: {
    label: "Syncing",
    dot: "bg-amber-flood animate-pulse",
    text: "text-amber-flood",
  },
  reconnecting: {
    label: "Reconnecting",
    dot: "bg-amber-flood animate-pulse",
    text: "text-amber-flood",
  },
  offline: {
    label: "Offline",
    dot: "bg-bone/40",
    text: "text-bone/60",
  },
};

export default function ScoreboardHeader({
  matches,
  selectedMatchId,
  onSelectMatch,
  onBackToHub,
  activeMatch,
  scorecard,
  wsStatus,
  isOfflineCached,
  cachedAt,
  user,
  onOpenAuth,
  onSimulateBall,
  simulating,
  theme,
  onToggleTheme,
}) {
  const statusInfo = STATUS_META[wsStatus] ?? STATUS_META.connecting;
  const battingTeam =
    scorecard?.currentInnings === 2 ? activeMatch?.teamB : activeMatch?.teamA;
  const bowlingTeam =
    scorecard?.currentInnings === 2 ? activeMatch?.teamA : activeMatch?.teamB;

  return (
    <header className="border-b border-hairline bg-carbon">
      <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6">
        {/* Top broadcast rail */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-bone/75 transition hover:text-bone focus:outline-none focus:ring-2 focus:ring-crimson"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Matches</span>
            </button>

            <span className="h-4 w-px bg-hairline" aria-hidden="true" />

            <span className="hidden font-display text-2xl font-extrabold uppercase leading-none tracking-tight text-bone sm:inline">
              Kr
              <span className="relative inline-block">
                ı
                <span className="absolute left-1/2 top-[1px] h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-crimson" />
              </span>
              kkbuzz
            </span>

            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${statusInfo.text}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
              {statusInfo.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {matches.length > 1 && (
              <>
                <label htmlFor="match-selector" className="sr-only">
                  Switch match
                </label>
                <select
                  id="match-selector"
                  value={selectedMatchId}
                  onChange={(e) => onSelectMatch(e.target.value)}
                  className="kb-input px-2.5 py-1.5 font-mono text-[11px] focus:border-bone/50 focus:outline-none"
                >
                  {matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.teamA} vs {m.teamB} ({m.format})
                    </option>
                  ))}
                </select>
              </>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              title={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              className="border border-hairline bg-slate-rail p-1.5 text-bone transition hover:border-bone/50 focus:outline-none focus:ring-2 focus:ring-crimson"
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            {user?.role === "admin" && (
              <button
                type="button"
                onClick={onSimulateBall}
                disabled={simulating}
                className="kb-amber-solid inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition hover:brightness-95 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-amber-flood"
              >
                {simulating ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Simulate</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 border border-hairline bg-slate-rail px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-bone transition hover:border-bone/50 focus:outline-none focus:ring-2 focus:ring-crimson"
            >
              {user?.role === "admin" ? (
                <ShieldCheck className="h-3.5 w-3.5 text-amber-flood" />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
              <span className="max-w-[92px] truncate">
                {user ? user.name : "Sign in"}
              </span>
            </button>
          </div>
        </div>

        {/* Offline cached notice */}
        {isOfflineCached && (
          <div
            role="status"
            className="mt-2 flex items-center gap-2 border-l-4 border-amber-flood bg-slate-rail px-3 py-1.5 text-xs font-medium text-bone"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-flood" />
            <span>
              Cached scorecard
              {cachedAt
                ? ` · saved ${new Date(cachedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : ""}
              . Syncing resumes automatically online.
            </span>
          </div>
        )}

        {/* Broadcast scoreboard strip flanked by team crests */}
        <div className="kb-sheet mt-2.5 flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-3">
            <TeamLogo
              code={battingTeam || "IND"}
              name={battingTeam || "IND"}
              size="lg"
            />
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-2xl font-extrabold uppercase leading-none tracking-tight text-[#111418]">
                  {battingTeam || "IND"}
                </span>
                <span className="font-mono text-2xl font-bold leading-none tabular-nums text-[#111418] sm:text-3xl">
                  {scorecard?.runs ?? 0}/{scorecard?.wickets ?? 0}
                </span>
                <span className="kb-sheet-muted font-mono text-xs tabular-nums sm:text-sm">
                  ({scorecard?.oversText ?? "0.0"})
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#4B5563]">
                <span className="font-mono uppercase tracking-wider">vs</span>
                <TeamLogo
                  code={bowlingTeam || "AUS"}
                  name={bowlingTeam || "AUS"}
                  size="sm"
                />
                <span className="font-medium text-[#111418]">
                  {bowlingTeam || "AUS"}
                </span>
                <span className="font-mono text-[10px] text-[#6B7280]">
                  · {activeMatch?.format ?? "T20"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-mono text-xs tabular-nums">
            <div>
              <span className="kb-sheet-muted block text-[9px] uppercase tracking-[0.16em]">
                Inn
              </span>
              <span className="font-bold text-[#111418]">
                {scorecard?.currentInnings ?? 1}
              </span>
            </div>
            <div>
              <span className="kb-sheet-muted block text-[9px] uppercase tracking-[0.16em]">
                RR
              </span>
              <span className="font-bold text-[#B42318]">
                {Number(scorecard?.runRate ?? 0).toFixed(2)}
              </span>
            </div>
            {scorecard?.target ? (
              <div>
                <span className="kb-sheet-muted block text-[9px] uppercase tracking-[0.16em]">
                  Target
                </span>
                <span className="font-bold text-[#111418]">{scorecard.target}</span>
              </div>
            ) : null}
            <div className="hidden sm:block">
              <span className="kb-sheet-muted block text-[9px] uppercase tracking-[0.16em]">
                Seq
              </span>
              <span className="kb-sheet-muted font-semibold">
                #{scorecard?.lastSeq ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
