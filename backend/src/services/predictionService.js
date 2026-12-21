import { prisma } from "../config/prisma.js";
import { broadcastToMatch } from "../ws/wsHub.js";
import { getCurrentCycleBalls } from "./scoringEngine.js";

export const BUCKET_ORDER = ["0-5", "6-10", "11+"];

export function getBucketForRuns(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function scorePrediction(predicted, actualBucket) {
  const idxA = BUCKET_ORDER.indexOf(predicted);
  const idxB = BUCKET_ORDER.indexOf(actualBucket);

  if (idxA === -1 || idxB === -1) return 0;
  if (idxA === idxB) return 10;
  if (Math.abs(idxA - idxB) === 1) return 3;
  return 0;
}

export async function scoreCompletedOver(matchId, innings, over) {
  const allBalls = await prisma.ball.findMany({
    where: { matchId },
    orderBy: { seq: "asc" },
    select: {
      innings: true,
      over: true,
      totalRuns: true,
    },
  });

  const { cycleBalls } = getCurrentCycleBalls(allBalls);
  const overBalls = cycleBalls.filter(
    (b) => b.innings === innings && b.over === over
  );

  if (overBalls.length === 0) {
    return null;
  }

  const overRuns = overBalls.reduce((sum, b) => sum + Number(b.totalRuns ?? 0), 0);
  const actualBucket = getBucketForRuns(overRuns);

  const unscored = await prisma.prediction.findMany({
    where: {
      matchId,
      innings,
      over,
      pointsAwarded: null,
    },
    select: {
      id: true,
      bucket: true,
    },
  });

  if (unscored.length > 0) {
    await prisma.$transaction(
      unscored.map((prediction) =>
        prisma.prediction.update({
          where: { id: prediction.id },
          data: {
            pointsAwarded: scorePrediction(prediction.bucket, actualBucket),
          },
        })
      )
    );
  }

  broadcastToMatch(matchId, { type: "leaderboard", matchId });

  return {
    actualRuns: overRuns,
    actualBucket,
    updatedCount: unscored.length,
  };
}
