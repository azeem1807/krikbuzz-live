import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { api } from "../lib/api.js";

const BUCKETS = [
  { id: "0-5", label: "0–5", hint: "Tight" },
  { id: "6-10", label: "6–10", hint: "Steady" },
  { id: "11+", label: "11+", hint: "Big" },
];

export default function PredictionsPanel({
  matchId,
  scorecard,
  balls,
  leaderboard,
  user,
  onOpenAuth,
  onRefreshLeaderboard,
}) {
  const currentInnings = scorecard?.currentInnings ?? 1;
  const currentLegalBalls = scorecard?.legalBalls ?? 0;
  const currentOver = Math.floor(currentLegalBalls / 6) + 1;

  const [targetOver, setTargetOver] = useState(currentOver + 1);
  const [selectedBucket, setSelectedBucket] = useState("6-10");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setTargetOver((prev) => (prev <= currentOver ? currentOver + 1 : prev));
  }, [currentOver, currentInnings]);

  const latestCycleStart = (() => {
    let idx = 0;
    for (let i = 1; i < balls.length; i += 1) {
      if (balls[i - 1].innings === 2 && balls[i].innings === 1) idx = i;
    }
    return idx;
  })();
  const cycleBalls = balls.slice(latestCycleStart);
  const isLocked = cycleBalls.some(
    (b) =>
      b.innings > currentInnings ||
      (b.innings === currentInnings && b.over >= targetOver)
  );

  const handleSubmit = async () => {
    if (!user) {
      onOpenAuth("submit an over call");
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      await api.submitPrediction(matchId, {
        innings: currentInnings,
        over: targetOver,
        bucket: selectedBucket,
      });
      setFeedback({
        type: "success",
        text: `Locked ${selectedBucket} runs for Inn ${currentInnings}, Over ${targetOver}.`,
      });
      onRefreshLeaderboard?.();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not submit prediction",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-label="Over predictions and leaderboard">
      <div className="flex items-center justify-between border-b border-hairline pb-2.5">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-bone">
            Over Call
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone/50">
            10 / 3 / 0 pts
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
            isLocked ? "text-crimson" : "text-amber-flood"
          }`}
        >
          {isLocked ? (
            <>
              <Lock className="h-3 w-3" /> Locked
            </>
          ) : (
            "Open"
          )}
        </span>
      </div>

      <div className="mt-3.5 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-bone/70">
            Innings <span className="font-mono font-semibold tabular-nums text-bone">{currentInnings}</span> · Target over
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTargetOver((o) => Math.max(1, o - 1))}
              aria-label="Previous over"
              className="h-7 w-7 border border-hairline bg-slate-rail font-mono font-bold text-bone transition hover:border-bone/50 focus:outline-none focus:ring-1 focus:ring-crimson"
            >
              -
            </button>
            <span className="w-7 text-center font-mono text-sm font-bold tabular-nums text-bone">
              {targetOver}
            </span>
            <button
              type="button"
              onClick={() => setTargetOver((o) => Math.min(20, o + 1))}
              aria-label="Next over"
              className="h-7 w-7 border border-hairline bg-slate-rail font-mono font-bold text-bone transition hover:border-bone/50 focus:outline-none focus:ring-1 focus:ring-crimson"
            >
              +
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Run buckets">
          {BUCKETS.map((b) => {
            const active = selectedBucket === b.id;
            return (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedBucket(b.id)}
                className={`border py-2.5 text-center transition focus:outline-none focus:ring-2 focus:ring-amber-flood ${
                  active
                    ? "kb-amber-solid"
                    : "border-hairline bg-slate-rail text-bone hover:border-bone/45"
                }`}
              >
                <span className="block font-mono text-sm font-bold tabular-nums">
                  {b.label}
                </span>
                <span
                  className={`mt-0.5 block font-mono text-[9px] uppercase tracking-wider ${
                    active ? "text-[#111418]/75" : "text-bone/55"
                  }`}
                >
                  {b.hint}
                </span>
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={`border-l-4 bg-slate-rail px-3 py-2 text-xs font-medium text-bone ${
              feedback.type === "error" ? "border-crimson" : "border-turf"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || (Boolean(user) && isLocked)}
          className="w-full border border-bone bg-bone px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-ink transition hover:border-crimson hover:bg-crimson hover:text-white disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus:ring-2 focus:ring-crimson"
        >
          {!user
            ? "Sign in to call over"
            : submitting
              ? "Locking..."
              : isLocked
                ? `Over ${targetOver} locked`
                : `Lock ${selectedBucket} · Over ${targetOver}`}
        </button>
      </div>

      {/* Leaderboard */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between border-b border-hairline pb-2">
          <h3 className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-bone/65">
            Standings
          </h3>
          <span className="font-mono text-[10px] tabular-nums text-bone/45">
            {leaderboard.length} ranked
          </span>
        </div>

        {leaderboard.length === 0 ? (
          <p className="py-5 text-center text-xs text-bone/50">
            Standings post when an over completes.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-hairline font-mono text-[9px] uppercase tracking-[0.16em] text-bone/50">
                <th className="py-2 pr-2">#</th>
                <th className="py-2">Fan</th>
                <th className="py-2 text-right">Exact</th>
                <th className="py-2 pl-2 text-right">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {leaderboard.slice(0, 8).map((row) => (
                <tr key={row.userId}>
                  <td className="py-2 pr-2 font-mono tabular-nums text-bone/55">
                    {row.rank}
                  </td>
                  <td className="max-w-[140px] truncate py-2 text-bone">
                    {row.name}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-bone/60">
                    {row.exactHits}
                  </td>
                  <td className="py-2 pl-2 text-right font-mono font-bold tabular-nums text-amber-flood">
                    {row.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
