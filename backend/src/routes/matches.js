import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { recordBall } from "../services/ballService.js";
import { computeScorecard } from "../services/scoringEngine.js";

const router = Router();

const simulateSchema = z.object({
  runsBat: z.number().int().min(0).max(6).optional(),
  extras: z.number().int().min(0).max(5).optional(),
  extraType: z.enum(["wide", "noball", "bye", "legbye"]).nullable().optional(),
  isWicket: z.boolean().optional(),
  wicketType: z.string().trim().min(1).max(40).nullable().optional(),
  batterName: z.string().trim().min(1).max(80).optional(),
  bowlerName: z.string().trim().min(1).max(80).optional(),
});

router.get("/", async (_req, res) => {
  const matches = await prisma.match.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      balls: {
        orderBy: { seq: "asc" },
      },
    },
  });

  const payload = matches.map(({ balls, ...match }) => ({
    ...match,
    scorecard: computeScorecard(balls, match),
  }));

  res.json({ matches: payload });
});

router.get("/:id/balls", async (req, res) => {
  const matchId = req.params.id;
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    return res.status(404).json({ error: `Match "${matchId}" not found` });
  }

  let sinceFilter = undefined;
  if (req.query.since !== undefined) {
    const raw = String(req.query.since).trim();
    const parsed = Number(raw);
    if (raw === "" || !Number.isInteger(parsed) || parsed < 0) {
      return res
        .status(400)
        .json({ error: "Query parameter 'since' must be a non-negative integer" });
    }
    sinceFilter = { gt: parsed };
  }

  const balls = await prisma.ball.findMany({
    where: {
      matchId,
      ...(sinceFilter ? { seq: sinceFilter } : {}),
    },
    orderBy: { seq: "asc" },
  });

  res.json({ balls });
});

router.post("/:id/simulate", requireAuth, requireAdmin, async (req, res) => {
  const matchId = req.params.id;
  const parsed = simulateSchema.parse(req.body ?? {});
  const customInput = Object.keys(parsed).length > 0 ? parsed : null;

  const { ball, scorecard } = await recordBall(matchId, customInput);
  res.status(201).json({ ball, scorecard });
});

export default router;
