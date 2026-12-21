import { Radio, RefreshCw, ShieldCheck, User, WifiOff, Zap } from "lucide-react";

const STATUS_META = {
  live: {
    label: "LIVE",
    dot: "bg-emerald-accent animate-pulse",
    pill: "bg-emerald-accent/15 text-emerald-300 ring-emerald-accent/30",
  },
  connecting: {
    label: "CONNECTING",
    dot: "bg-amber-400 animate-pulse",
    pill: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  },
  reconnecting: {
    label: "RECONNECTING",
    dot: "bg-amber-400 animate-ping",
    pill: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  },
  offline: {
    label: "OFFLINE",
    dot: "bg-rose-400",
    pill: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
  },
};

export default function ScoreboardHeader({
  matches,
  selectedMatchId,
  onSelectMatch,
  activeMatch,
  scorecard,
  wsStatus,
  isOfflineCached,
  cachedAt,
  user,
  onOpenAuth,
  onSimulateBall,
  simulating,
}) {
  const statusInfo = STATUS_META[wsStatus] ?? STATUS_META.connecting;
  const battingTeam =
    scorecard?.currentInnings === 2 ? activeMatch?.teamB : activeMatch?.teamA;
  const bowlingTeam =
    scorecard?.currentInnings === 2 ? activeMatch?.teamA : activeMatch?.teamB;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-obsidian/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-accent/15 text-emerald-accent ring-1 ring-emerald-accent/30">
              <Radio className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  Krikbuzz Live
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ring-1 ${statusInfo.pill}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                  {statusInfo.label}
                </span>
              </div>
              <p className="hidden text-xs text-slate-400 sm:block">
                {activeMatch?.title ?? "Live Cricket Match Centre"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="match-selector" className="sr-only">
              Select match
            </label>
            <select
              id="match-selector"
              value={selectedMatchId}
              onChange={(e) => onSelectMatch(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-surface px-3 py-1.5 font-mono text-xs text-slate-200 focus:border-emerald-accent focus:outline-none focus:ring-1 focus:ring-emerald-accent"
            >
              {(matches.length > 0
                ? matches
                : [{ id: selectedMatchId, teamA: "IND", teamB: "AUS", format: "T20" }]
              ).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} · {m.teamA} vs {m.teamB} ({m.format})
                </option>
              ))}
            </select>

            {user?.role === "admin" && (
              <button
                type="button"
                onClick={onSimulateBall}
                disabled={simulating}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-indigo-accent"
              >
                {simulating ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Simulate Ball</span>
                <span className="sm:hidden">Sim</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-surface px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-accent"
            >
              {user?.role === "admin" ? (
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-300" />
              ) : (
                <User className="h-3.5 w-3.5 text-emerald-accent" />
              )}
              <span className="max-w-[90px] truncate">
                {user ? user.name : "Sign in"}
              </span>
            </button>
          </div>
        </div>

        {/* Offline cached banner */}
        {isOfflineCached && (
          <div
            role="status"
            className="mt-2.5 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>
              Viewing offline cached scorecard
              {cachedAt
                ? ` from ${new Date(cachedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : ""}
              . Will auto-sync when reconnected.
            </span>
          </div>
        )}

        {/* Scorecard hero strip */}
        <div className="card-surface mt-3 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-4 py-3 sm:px-5">
          <div className="flex items-baseline gap-3">
            <span className="rounded-lg bg-emerald-accent/15 px-2 py-0.5 font-mono text-xs font-bold text-emerald-accent ring-1 ring-emerald-accent/30">
              {battingTeam || "IND"}
            </span>
            <span className="font-mono text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {scorecard?.runs ?? 0}/{scorecard?.wickets ?? 0}
            </span>
            <span className="font-mono text-sm text-slate-400">
              ({scorecard?.oversText ?? "0.0"} ov)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Innings
              </span>
              <span className="font-mono font-semibold text-slate-200">
                {scorecard?.currentInnings ?? 1} · vs {bowlingTeam || "AUS"}
              </span>
            </div>
            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Run Rate
              </span>
              <span className="font-mono font-semibold text-emerald-accent">
                {Number(scorecard?.runRate ?? 0).toFixed(2)}
              </span>
            </div>
            {scorecard?.target ? (
              <div>
                <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Target
                </span>
                <span className="font-mono font-semibold text-indigo-300">
                  {scorecard.target}
                </span>
              </div>
            ) : null}
            <div className="hidden sm:block">
              <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Last Seq
              </span>
              <span className="font-mono font-semibold text-slate-300">
                #{scorecard?.lastSeq ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
