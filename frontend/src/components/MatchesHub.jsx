import { ArrowRight, Moon, RefreshCw, Sun, User, WifiOff } from "lucide-react";
import TeamLogo from "./TeamLogo.jsx";

function getInningsScore(scorecard, innNum) {
  const inn = scorecard?.innings?.[innNum];
  if (!inn) return null;
  const started =
    inn.legalBalls > 0 || inn.runs > 0 || inn.wickets > 0 || scorecard?.currentInnings === innNum;
  if (!started) return null;
  return {
    runs: inn.runs ?? 0,
    wickets: inn.wickets ?? 0,
    oversText: inn.oversText ?? "0.0",
  };
}

function getStatusLine(match, isLive, isCompleted) {
  const sc = match.scorecard;
  if (!sc) {
    return match.venue ? match.venue : "Toss pending · Scheduled fixture";
  }
  if (isCompleted) {
    return `Final · RR ${Number(sc.runRate ?? 0).toFixed(2)}`;
  }
  if (sc.target) {
    const need = Math.max(0, sc.target - sc.runs);
    return `Target ${sc.target} · Need ${need} · RR ${Number(sc.runRate ?? 0).toFixed(2)}`;
  }
  return `${isLive ? "In progress" : "1st innings"} · RR ${Number(sc.runRate ?? 0).toFixed(2)}`;
}

function MatchCard({ match, onOpenMatch }) {
  const sc = match.scorecard;
  const status = (match.status || "live").toLowerCase();
  const isLive = status === "live";
  const isCompleted = status === "completed";

  const stripClass = isLive
    ? "kb-match-strip-live"
    : isCompleted
      ? "kb-match-strip-completed"
      : "kb-match-strip-upcoming";
  const statusLabel = isLive
    ? "Live"
    : isCompleted
      ? "Completed"
      : "Upcoming";
  const actionLabel = isLive
    ? "Open Match Desk"
    : isCompleted
      ? "View Scorecard"
      : "Match Preview";

  const inn1 = getInningsScore(sc, 1);
  const inn2 = getInningsScore(sc, 2);
  const teamABatting = isLive && (sc?.currentInnings ?? 1) === 1;
  const teamBBatting = isLive && sc?.currentInnings === 2;

  return (
    <button
      type="button"
      onClick={() => onOpenMatch(match.id)}
      className="kb-match-card group flex w-full flex-col overflow-hidden text-left"
    >
      {/* Top meta strip */}
      <div
        className={`flex items-center justify-between gap-2 px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.15em] ${stripClass}`}
      >
        <span className="inline-flex items-center gap-1.5">
          {isLive && (
            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          )}
          {statusLabel}
        </span>
        <span className="tabular-nums opacity-95">
          {match.format || "T20"} · {match.id}
        </span>
      </div>

      {/* Team scorecard rows */}
      <div className="flex flex-1 flex-col px-4 py-3.5" aria-live={isLive ? "polite" : "off"}>
        <p className="mb-3 truncate font-mono text-[10px] uppercase tracking-[0.12em] text-[#4B5563]">
          {match.title}
        </p>

        <div className="space-y-2.5">
          {/* Team A */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <TeamLogo code={match.teamA} name={match.teamA} size="md" />
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="font-display text-2xl font-extrabold uppercase leading-none tracking-tight text-[#111418]">
                  {match.teamA}
                </span>
                {teamABatting && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#D92D20]"
                    title="Batting now"
                    aria-label="Batting"
                  />
                )}
              </div>
            </div>

            <div className="shrink-0 text-right font-mono tabular-nums">
              {inn1 ? (
                <span className="text-base font-bold text-[#111418]">
                  {inn1.runs}/{inn1.wickets}{" "}
                  <span className="text-xs font-medium text-[#4B5563]">
                    ({inn1.oversText})
                  </span>
                </span>
              ) : (
                <span className="text-xs font-medium text-[#6B7280]">—</span>
              )}
            </div>
          </div>

          {/* Team B */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <TeamLogo code={match.teamB} name={match.teamB} size="md" />
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="font-display text-2xl font-extrabold uppercase leading-none tracking-tight text-[#111418]">
                  {match.teamB}
                </span>
                {teamBBatting && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#D92D20]"
                    title="Batting now"
                    aria-label="Batting"
                  />
                )}
              </div>
            </div>

            <div className="shrink-0 text-right font-mono tabular-nums">
              {inn2 ? (
                <span className="text-base font-bold text-[#111418]">
                  {inn2.runs}/{inn2.wickets}{" "}
                  <span className="text-xs font-medium text-[#4B5563]">
                    ({inn2.oversText})
                  </span>
                </span>
              ) : (
                <span className="text-[11px] font-medium text-[#6B7280]">
                  {inn1 ? "Yet to bat" : "—"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Status / target meta */}
        <p className="kb-sheet-divider mt-3.5 border-t pt-2.5 font-mono text-[11px] font-medium tabular-nums text-[#374151]">
          {getStatusLine(match, isLive, isCompleted)}
        </p>
      </div>

      {/* Footer action cue */}
      <div className="kb-sheet-divider flex items-center justify-between border-t bg-black/[0.03] px-4 py-2 transition-colors group-hover:bg-[#111418]">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#111418] transition-colors group-hover:text-white">
          {actionLabel}
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-[#D92D20] transition-transform group-hover:translate-x-1 group-hover:text-[#EAB308]" />
      </div>
    </button>
  );
}

export default function MatchesHub({
  matches,
  onOpenMatch,
  onRefresh,
  loading,
  error,
  isOfflineCached,
  cachedAt,
  user,
  onOpenAuth,
  theme,
  onToggleTheme,
}) {
  const liveMatches = matches.filter((m) => (m.status || "live") === "live");
  const upcomingMatches = matches.filter((m) => m.status === "upcoming");
  const completedMatches = matches.filter((m) => m.status === "completed");

  const sections = [
    { id: "live", title: "Live Now", items: liveMatches },
    { id: "upcoming", title: "Upcoming", items: upcomingMatches },
    { id: "completed", title: "Completed", items: completedMatches },
  ];

  return (
    <div className="min-h-screen bg-carbon text-bone">
      {/* Masthead */}
      <header className="border-b border-hairline bg-carbon">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight text-bone">
              Kr
              <span className="relative inline-block">
                ı
                <span className="absolute left-1/2 top-[2px] h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-crimson" />
              </span>
              kkbuzz
            </span>

            {liveMatches.length > 0 && (
              <span className="kb-crimson-solid inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                {liveMatches.length} Live
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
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

            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh matches"
              className="border border-hairline bg-slate-rail p-1.5 text-bone transition hover:border-bone/50 focus:outline-none focus:ring-2 focus:ring-crimson"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 border border-hairline bg-slate-rail px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-bone transition hover:border-bone/50 focus:outline-none focus:ring-2 focus:ring-crimson"
            >
              <User className="h-3.5 w-3.5" />
              <span className="max-w-[96px] truncate">{user ? user.name : "Sign in"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-crimson">
              Broadcast Schedule
            </p>
            <h1 className="mt-1 font-display text-4xl font-extrabold uppercase leading-none tracking-tight text-bone sm:text-5xl">
              Matches Hub
            </h1>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-bone/65">
            Select any fixture to open live ball-by-ball notes, over predictions, fan wire, and stats desk Q&amp;A.
          </p>
        </div>

        {isOfflineCached && (
          <div
            role="status"
            className="mt-5 flex items-center gap-2 border-l-4 border-amber-flood bg-slate-rail px-4 py-2.5 text-xs font-medium text-bone"
          >
            <WifiOff className="h-4 w-4 shrink-0 text-amber-flood" />
            <span>
              Offline mode — showing saved scorecard snapshot
              {cachedAt
                ? ` (${new Date(cachedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })})`
                : ""}
              .
            </span>
          </div>
        )}

        {error && !isOfflineCached && (
          <div
            role="alert"
            className="mt-5 border-l-4 border-crimson bg-slate-rail px-4 py-2.5 text-xs font-medium text-bone"
          >
            {error}
          </div>
        )}

        {loading && matches.length === 0 ? (
          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-52 animate-pulse bg-slate-rail" />
            ))}
          </div>
        ) : matches.length === 0 ? (
          <div className="mt-7 border border-dashed border-hairline px-6 py-14 text-center">
            <p className="font-display text-2xl font-bold uppercase text-bone/80">
              No matches scheduled
            </p>
            <p className="mt-1 text-xs text-bone/55">
              Start the backend server and run the database seed to load the live demo fixture.
            </p>
          </div>
        ) : (
          <div className="mt-7 space-y-9">
            {sections
              .filter((section) => section.items.length > 0)
              .map((section) => (
                <section key={section.id} aria-label={section.title}>
                  <div className="mb-3.5 flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold uppercase tracking-wide text-bone">
                      {section.title}
                    </h2>
                    <span className="font-mono text-[11px] tabular-nums text-bone/50">
                      {section.items.length} fixture{section.items.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {section.items.map((match) => (
                      <MatchCard
                        key={match.id}
                        match={match}
                        onOpenMatch={onOpenMatch}
                      />
                    ))}
                  </div>
                </section>
              ))}
          </div>
        )}
      </main>
    </div>
  );
}
