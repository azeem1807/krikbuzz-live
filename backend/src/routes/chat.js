import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { moderateChatMessage } from "../services/aiService.js";
import { broadcastToMatch } from "../ws/wsHub.js";

const router = Router();

const RATE_WINDOW_MS = 10_000;
const RATE_MAX_MESSAGES = 5;

/** @type {Map<string, number[]>} */
const userMessageTimestamps = new Map();

const chatBodySchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(400, "Message must be 400 characters or fewer"),
});

function checkRateLimit(userId) {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (userMessageTimestamps.get(userId) ?? []).filter(
    (ts) => ts > cutoff
  );

  if (recent.length >= RATE_MAX_MESSAGES) {
    userMessageTimestamps.set(userId, recent);
    return false;
  }

  recent.push(now);
  userMessageTimestamps.set(userId, recent);
  return true;
}

router.get("/:id/chat", async (req, res) => {
  const matchId = req.params.id;
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    return res.status(404).json({ error: `Match "${matchId}" not found` });
  }

  let limit = 50;
  if (req.query.limit !== undefined) {
    const parsed = Number(req.query.limit);
    if (!Number.isInteger(parsed) || parsed < 1) {
      return res
        .status(400)
        .json({ error: "Query parameter 'limit' must be a positive integer" });
    }
    limit = Math.min(parsed, 200);
  }

  const latestDesc = await prisma.chatMessage.findMany({
    where: { matchId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      user: {
        select: { id: true, name: true, role: true },
      },
    },
  });

  res.json({ messages: latestDesc.reverse() });
});

router.post("/:id/chat", requireAuth, async (req, res) => {
  const matchId = req.params.id;
  const data = chatBodySchema.parse(req.body ?? {});

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    return res.status(404).json({ error: `Match "${matchId}" not found` });
  }

  if (!checkRateLimit(req.user.id)) {
    return res.status(429).json({
      error: "Rate limit exceeded (max 5 messages per 10 seconds)",
    });
  }

  const moderation = await moderateChatMessage(data.text);
  if (!moderation.allowed) {
    return res.status(422).json({
      error: "Message blocked by moderation",
      reason: moderation.reason || "Message violates community guidelines",
    });
  }

  const message = await prisma.chatMessage.create({
    data: {
      matchId,
      userId: req.user.id,
      text: data.text,
    },
    include: {
      user: {
        select: { id: true, name: true, role: true },
      },
    },
  });

  broadcastToMatch(matchId, {
    type: "chat",
    matchId,
    message,
  });

  return res.status(201).json({ message });
});

export default router;
