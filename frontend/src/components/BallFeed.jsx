import { Activity, AlertCircle, Sparkles } from "lucide-react";

function getBallBadgeStyle(ball) {
  if (ball.isWicket) {
    return "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40";
  }
  if (ball.runsBat === 6) {
    return "bg-indigo-accent/25 text-indigo-200 ring-1 ring-indigo-accent/50";
  }
  if (ball.runsBat === 4) {
    return "bg-emerald-accent/20 text-emerald-300 ring-1 ring-emerald-accent/40";
  }
  if (ball.extraType === "wide" || ball.extraType === "noball") {
    return "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/35";
  }
  if (ball.totalRuns === 0) {
    return "bg-slate-800 text-slate-400 ring-1 ring-slate-700";
  }
  return "bg-slate-800/80 text-slate-200 ring-1 ring-slate-700/80";
}

function getShortBadgeText(ball) {
  if (ball.isWicket) return "W";
  if (ball.extraType === "wide") return `${ball.totalRuns}Wd`;
  if (ball.extraType === "noball") return `${ball.totalRuns}Nb`;
  if (ball.extraType === "bye") return `${ball.totalRuns}B`;
  if (ball.extraType === "legbye") return `${ball.totalRuns}Lb`;
  return String(ball.runsBat ?? ball.totalRuns ?? 0);
}

export default function BallFeed({ balls, loading, error }) {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  return (
    <section
      aria-label="Live ball-by-ball commentary feed"
      className="card-surface flex flex-col rounded-2xl p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-emerald-accent" />
          <h2 className="text-sm font-semibold text-white">Ball-by-Ball Feed</h2>
        </div>
        <span className="font-mono text-[11px] text-slate-400">
          {ordered.length} deliveries
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && ordered.length === 0 ? (
        <div className="space-y-3 py-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-xl border border-slate-800/80 bg-obsidian/60 p-3"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-slate-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/3 rounded bg-slate-800" />
                  <div className="h-2.5 w-3/4 rounded bg-slate-800/70" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : ordered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-obsidian/40 px-4 py-10 text-center">
          <p className="text-sm font-medium text-slate-300">No deliveries yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Waiting for the next live ball broadcast...
          </p>
        </div>
      ) : (
        <div className="subtle-scroll max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
          {ordered.map((ball) => (
            <article
              key={ball.seq}
              className="rounded-xl border border-slate-800/80 bg-obsidian/60 p-3 transition hover:border-slate-700"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold ${getBallBadgeStyle(
                    ball
                  )}`}
                >
                  {getShortBadgeText(ball)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        {ball.innings}.{ball.over - 1}.{ball.ballInOver}
                      </span>
                      <span className="text-xs font-semibold text-slate-200">
                        {ball.eventText}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-500">
                      #{ball.seq}
                    </span>
                  </div>

                  <p className="mt-0.5 text-xs text-slate-400">
                    {ball.bowlerName} to{" "}
                    <span className="text-slate-200">{ball.batterName}</span>
                  </p>

                  {ball.commentary ? (
                    <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-300">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-accent" />
                      <span>{ball.commentary}</span>
                    </p>
                  ) : (
                    <div className="mt-2 flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                      <Sparkles className="h-3 w-3 animate-pulse text-indigo-accent" />
                      <span className="animate-pulse">Generating commentary...</span>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
