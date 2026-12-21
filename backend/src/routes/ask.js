import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { answerMatchQuestion } from "../services/aiService.js";
import { computeScorecard } from "../services/scoringEngine.js";

const router = Router();

const askBodySchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Question cannot be empty")
    .max(500, "Question must be 500 characters or fewer"),
});

function pickTopScorer(batterStats = []) {
  if (batterStats.length === 0) return null;
  return [...batterStats].sort(
    (a, b) => b.runs - a.runs || a.balls - b.balls
  )[0];
}

function pickTopWicketTaker(bowlerStats = []) {
  if (bowlerStats.length === 0) return null;
  return [...bowlerStats].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  )[0];
}

router.post("/:id/ask", async (req, res) => {
  const matchId = req.params.id;
  const data = askBodySchema.parse(req.body ?? {});

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      balls: {
        orderBy: { seq: "asc" },
      },
    },
  });

  if (!match) {
    return res.status(404).json({ error: `Match "${matchId}" not found` });
  }

  const scorecard = computeScorecard(match.balls, match);
  const topScorer = pickTopScorer(scorecard.batterStats);
  const topWicketTaker = pickTopWicketTaker(scorecard.bowlerStats);

  const statsSnapshot = {
    matchId: match.id,
    title: match.title,
    teamA: match.teamA,
    teamB: match.teamB,
    format: match.format,
    status: match.status,
    currentInnings: scorecard.currentInnings,
    runs: scorecard.runs,
    wickets: scorecard.wickets,
    overs: scorecard.oversText,
    runRate: scorecard.runRate,
    target: scorecard.target,
    topScorer,
    topWicketTaker,
    batterStats: scorecard.batterStats,
    bowlerStats: scorecard.bowlerStats,
    inningsSummary: {
      1: {
        runs: scorecard.innings[1].runs,
        wickets: scorecard.innings[1].wickets,
        overs: scorecard.innings[1].oversText,
        runRate: scorecard.innings[1].runRate,
      },
      2: {
        runs: scorecard.innings[2].runs,
        wickets: scorecard.innings[2].wickets,
        overs: scorecard.innings[2].oversText,
        runRate: scorecard.innings[2].runRate,
      },
    },
    recentBalls: match.balls.slice(-12).map((b) => ({
      seq: b.seq,
      innings: b.innings,
      over: b.over,
      ballInOver: b.ballInOver,
      batterName: b.batterName,
      bowlerName: b.bowlerName,
      runsBat: b.runsBat,
      extras: b.extras,
      extraType: b.extraType,
      totalRuns: b.totalRuns,
      isWicket: b.isWicket,
      wicketType: b.wicketType,
      eventText: b.eventText,
      commentary: b.commentary,
    })),
  };

  const { answer } = await answerMatchQuestion(data.question, statsSnapshot);
  return res.status(200).json({ answer });
});

export default router;
