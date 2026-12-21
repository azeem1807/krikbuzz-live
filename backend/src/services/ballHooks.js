import { prisma } from "../config/prisma.js";
import { broadcastToMatch } from "../ws/wsHub.js";
import { generateBallCommentary } from "./aiService.js";
import { onBallRecorded } from "./ballEvents.js";
import { scoreCompletedOver } from "./predictionService.js";

async function handleAsyncCommentary(ball, scorecard) {
  try {
    const commentary = await generateBallCommentary(ball, scorecard);

    await prisma.ball.update({
      where: { id: ball.id },
      data: { commentary },
    });

    broadcastToMatch(ball.matchId, {
      type: "commentary",
      matchId: ball.matchId,
      seq: ball.seq,
      commentary,
    });
  } catch (err) {
    console.error(
      `[ballHooks] Async commentary failed for seq=${ball?.seq}:`,
      err.message
    );
  }
}

async function handleCompletedOver(ball) {
  try {
    await scoreCompletedOver(ball.matchId, ball.innings, ball.over);
  } catch (err) {
    console.error(
      `[ballHooks] Over scoring failed for match=${ball?.matchId} ${ball?.innings}.${ball?.over}:`,
      err.message
    );
  }
}

export function registerBallHooks() {
  return onBallRecorded(({ ball, scorecard }) => {
    if (!ball) return;

    // Fire-and-forget so AI generation and prediction scoring never block live ball broadcasts.
    void handleAsyncCommentary(ball, scorecard);

    if (ball.isLegal && ball.ballInOver === 6) {
      void handleCompletedOver(ball);
    }
  });
}
