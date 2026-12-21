import { useEffect, useState } from "react";
import { Lock, Target, Trophy } from "lucide-react";
import { api } from "../lib/api.js";

const BUCKETS = [
  { id: "0-5", label: "0–5 runs", hint: "Tight over" },
  { id: "6-10", label: "6–10 runs", hint: "Steady over" },
  { id: "11+", label: "11+ runs", hint: "Big over" },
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

  // Determine whether targetOver has already started in the latest match cycle.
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
      onOpenAuth();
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
        text: `Locked ${selectedBucket} runs for Innings ${currentInnings}, Over ${targetOver}.`,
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
    <section
      aria-label="Over predictions and leaderboard"
      className="card-surface flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-indigo-accent" />
          <h2 className="text-sm font-semibold text-white">Predict Next Over</h2>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ring-1 ${
            isLocked
              ? "bg-rose-500/15 text-rose-300 ring-rose-500/30"
              : "bg-emerald-accent/15 text-emerald-300 ring-emerald-accent/30"
          }`}
        >
          {isLocked ? (
            <>
              <Lock className="h-3 w-3" /> LOCKED
            </>
          ) : (
            "OPEN"
          )}
        </span>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-obsidian/60 p-3">
        <div className="mb-3 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-400">
            Innings <span className="font-mono text-white">{currentInnings}</span> · Target over:
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTargetOver((o) => Math.max(1, o - 1))}
              className="h-6 w-6 rounded-md border border-slate-700 bg-surface font-mono text-slate-200 hover:border-slate-500"
              aria-label="Previous over"
            >
              -
            </button>
            <span className="w-8 text-center font-mono font-semibold text-white">
              {targetOver}
            </span>
            <button
              type="button"
              onClick={() => setTargetOver((o) => Math.min(20, o + 1))}
              className="h-6 w-6 rounded-md border border-slate-700 bg-surface font-mono text-slate-200 hover:border-slate-500"
              aria-label="Next over"
            >
              +
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Run buckets">
          {BUCKETS.map((b) => (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={selectedBucket === b.id}
              onClick={() => setSelectedBucket(b.id)}
              className={`rounded-xl border px-2 py-2.5 text-center transition focus:outline-none focus:ring-2 focus:ring-indigo-accent ${
                selectedBucket === b.id
                  ? "border-indigo-accent bg-indigo-accent/20 text-white"
                  : "border-slate-800 bg-surface text-slate-300 hover:border-slate-600"
              }`}
            >
              <span className="block font-mono text-xs font-bold">{b.id}</span>
              <span className="mt-0.5 block text-[10px] text-slate-400">{b.hint}</span>
            </button>
          ))}
        </div>

        <p className="mt-2.5 text-center font-mono text-[10px] text-slate-500">
          Scoring: 10 exact · 3 adjacent · 0 miss
        </p>

        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={`mt-2.5 rounded-lg px-3 py-2 text-xs ${
              feedback.type === "error"
                ? "border border-rose-500/30 bg-rose-500/10 text-rose-200"
                : "border border-emerald-accent/30 bg-emerald-accent/10 text-emerald-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || (Boolean(user) && isLocked)}
          className="mt-3 w-full rounded-xl bg-indigo-accent px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-accent"
        >
          {!user
            ? "Sign in to predict"
            : submitting
              ? "Locking prediction..."
              : isLocked
                ? `Over ${targetOver} locked`
                : `Predict ${selectedBucket} for Over ${targetOver}`}
        </button>
      </div>

      {/* Leaderboard */}
      <div>
        <div className="mb-2 flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Leaderboard
          </h3>
        </div>

        {leaderboard.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-800 bg-obsidian/40 px-3 py-4 text-center text-xs text-slate-500">
            No scored predictions yet. Complete an over to update standings.
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-800/80">
            <table className="w-full text-left text-xs">
              <thead className="bg-obsidian/80 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-2 py-2">Fan</th>
                  <th className="px-2 py-2 text-right">Exact</th>
                  <th className="px-3 py-2 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 bg-obsidian/40">
                {leaderboard.slice(0, 8).map((row) => (
                  <tr key={row.userId}>
                    <td className="px-3 py-2 font-mono text-slate-400">{row.rank}</td>
                    <td className="max-w-[130px] truncate px-2 py-2 font-medium text-slate-200">
                      {row.name}
                    </td>
                    <td className="px-2 py-2 text-right font-mono text-slate-400">
                      {row.exactHits}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-emerald-accent">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
