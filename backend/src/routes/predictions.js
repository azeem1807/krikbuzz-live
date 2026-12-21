import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { BUCKET_ORDER } from "../services/predictionService.js";
import { getCurrentCycleBalls } from "../services/scoringEngine.js";

const router = Router();

const createPredictionSchema = z.object({
  innings: z.number().int().min(1),
  over: z.number().int().min(1),
  bucket: z.enum(BUCKET_ORDER),
});

router.post("/:id/predictions", requireAuth, async (req, res) => {
  const matchId = req.params.id;
  const data = createPredictionSchema.parse(req.body ?? {});

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    return res.status(404).json({ error: `Match "${matchId}" not found` });
  }

  const balls = await prisma.ball.findMany({
    where: { matchId },
    orderBy: { seq: "asc" },
    select: { innings: true, over: true },
  });

  const { cycleBalls } = getCurrentCycleBalls(balls);
  const alreadyStarted = cycleBalls.some(
    (b) =>
      b.innings > data.innings ||
      (b.innings === data.innings && b.over >= data.over)
  );

  if (alreadyStarted) {
    return res.status(409).json({
      error: "Over has already started; predictions are locked",
    });
  }

  try {
    const prediction = await prisma.prediction.create({
      data: {
        matchId,
        userId: req.user.id,
        innings: data.innings,
        over: data.over,
        bucket: data.bucket,
      },
    });

    return res.status(201).json({ prediction });
  } catch (err) {
    if (err?.code === "P2002") {
      return res.status(409).json({
        error: "You already predicted this over",
      });
    }
    throw err;
  }
});

router.get("/:id/leaderboard", async (req, res) => {
  const matchId = req.params.id;

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    return res.status(404).json({ error: `Match "${matchId}" not found` });
  }

  const scoredPredictions = await prisma.prediction.findMany({
    where: {
      matchId,
      pointsAwarded: { not: null },
    },
    select: {
      userId: true,
      pointsAwarded: true,
      user: {
        select: { id: true, name: true },
      },
    },
  });

  const totals = new Map();
  for (const row of scoredPredictions) {
    const entry = totals.get(row.userId) ?? {
      userId: row.userId,
      name: row.user?.name ?? "Fan",
      points: 0,
      exactHits: 0,
      totalPredictions: 0,
    };
    const pts = Number(row.pointsAwarded ?? 0);
    entry.points += pts;
    if (pts === 10) entry.exactHits += 1;
    entry.totalPredictions += 1;
    totals.set(row.userId, entry);
  }

  const sorted = Array.from(totals.values()).sort(
    (a, b) =>
      b.points - a.points ||
      b.exactHits - a.exactHits ||
      a.name.localeCompare(b.name)
  );

  const leaderboard = sorted.map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));

  res.json({ leaderboard });
});

export default router;
