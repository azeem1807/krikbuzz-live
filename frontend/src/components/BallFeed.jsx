import { AlertCircle } from "lucide-react";

function getBallBadgeStyle(ball) {
  if (ball.isWicket) {
    return "kb-crimson-solid border";
  }
  if (ball.runsBat === 6) {
    return "kb-amber-solid border";
  }
  if (ball.runsBat === 4) {
    return "kb-turf-solid border";
  }
  if (ball.extraType === "wide" || ball.extraType === "noball") {
    return "border border-amber-flood bg-slate-rail text-amber-flood";
  }
  if (ball.totalRuns === 0) {
    return "border border-hairline bg-slate-rail text-bone/60";
  }
  return "border border-hairline bg-slate-rail text-bone";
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
    <section aria-label="Live notes ball-by-ball feed">
      <div className="flex items-baseline justify-between border-b border-hairline pb-2.5">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-bone">
            Live Notes
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone/50">
            Ball by Ball
          </span>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-bone/55">
          {ordered.length} balls
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 border-l-4 border-crimson bg-slate-rail px-3 py-2 text-xs text-bone"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-crimson" />
          <span>{error}</span>
        </div>
      )}

      {loading && ordered.length === 0 ? (
        <div className="divide-y divide-hairline">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex animate-pulse gap-3 py-3.5">
              <div className="h-9 w-9 shrink-0 bg-slate-rail" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-1/3 bg-slate-rail" />
                <div className="h-2.5 w-3/4 bg-slate-rail/70" />
              </div>
            </div>
          ))}
        </div>
      ) : ordered.length === 0 ? (
        <div className="border-b border-hairline py-10 text-center">
          <p className="font-display text-lg font-bold uppercase text-bone/75">
            No deliveries yet
          </p>
          <p className="mt-1 text-xs text-bone/50">
            Waiting for the next ball from the match desk.
          </p>
        </div>
      ) : (
        <div className="subtle-scroll max-h-[560px] divide-y divide-hairline overflow-y-auto pr-1">
          {ordered.map((ball) => (
            <article key={ball.seq} className="flex items-start gap-3 py-3.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center font-mono text-xs font-bold tabular-nums ${getBallBadgeStyle(
                  ball
                )}`}
              >
                {getShortBadgeText(ball)}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-xs font-bold tabular-nums text-bone">
                      {ball.innings}.{ball.over - 1}.{ball.ballInOver}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        ball.isWicket
                          ? "text-crimson"
                          : ball.runsBat === 6
                            ? "text-amber-flood"
                            : "text-bone"
                      }`}
                    >
                      {ball.eventText}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] tabular-nums text-bone/45">
                    #{ball.seq}
                  </span>
                </div>

                <p className="mt-0.5 text-[11px] text-bone/60">
                  {ball.bowlerName} to{" "}
                  <span className="font-medium text-bone/90">{ball.batterName}</span>
                </p>

                {ball.commentary ? (
                  <p className="mt-1.5 text-[13px] leading-snug text-bone/85">
                    {ball.commentary}
                  </p>
                ) : (
                  <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-bone/45">
                    Writing note...
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
