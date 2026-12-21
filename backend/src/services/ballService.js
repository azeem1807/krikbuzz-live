import { prisma } from "../config/prisma.js";
import { emitBallRecorded } from "./ballEvents.js";
import { computeScorecard, getNextBallPosition } from "./scoringEngine.js";

const WICKET_TYPES = ["Bowled", "Caught", "LBW", "Run Out", "Stumped"];
const MAX_TX_RETRIES = 3;
const TX_OPTIONS = {
  maxWait: 10_000,
  timeout: 20_000,
};

const TRANSIENT_DB_CODES = new Set([
  "P1001", // Can't reach database server
  "P1002", // Database server timed out
  "P1008", // Operations timed out
  "P1017", // Server has closed the connection
  "P2024", // Timed out fetching a connection from the pool
]);

export function isTransientDbError(err) {
  return (
    err?.name === "PrismaClientInitializationError" ||
    TRANSIENT_DB_CODES.has(err?.code) ||
    TRANSIENT_DB_CODES.has(err?.errorCode) ||
    Boolean(err?.isTransientDb)
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toControlledDbError(err) {
  const code = err?.code || err?.errorCode || err?.name || "DB_UNAVAILABLE";
  const controlled = new Error(
    `Database temporarily unreachable (${code}); please retry shortly`
  );
  controlled.statusCode = 503;
  controlled.isTransientDb = true;
  controlled.code = code;
  return controlled;
}

/** @type {Map<string, Promise<unknown>>} */
const matchQueues = new Map();

function enqueueForMatch(matchId, task) {
  const prev = matchQueues.get(matchId) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  matchQueues.set(matchId, next);
  next.catch(() => {}).finally(() => {
    if (matchQueues.get(matchId) === next) {
      matchQueues.delete(matchId);
    }
  });
  return next;
}

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

export function buildEventText({
  runsBat = 0,
  extras = 0,
  extraType = null,
  isWicket = false,
  wicketType = null,
}) {
  if (isWicket) {
    return `WICKET! ${wicketType || "Out"}`;
  }

  if (extraType === "wide") {
    return `WIDE +${extras || 1}`;
  }

  if (extraType === "noball") {
    const suffix =
      runsBat > 0 ? ` (${runsBat} run${runsBat === 1 ? "" : "s"})` : "";
    return `NO BALL +${extras || 1}${suffix}`;
  }

  if (extraType === "bye") {
    return `BYE ${extras || 1}`;
  }

  if (extraType === "legbye") {
    return `LEG BYE ${extras || 1}`;
  }

  if (runsBat === 6) return "SIX!";
  if (runsBat === 4) return "FOUR!";
  if (runsBat === 0) return "Dot ball";
  return `${runsBat} run${runsBat === 1 ? "" : "s"}`;
}

function selectLineups(match, players, innings) {
  const battingTeam = innings === 1 ? match.teamA : match.teamB;
  const bowlingTeam = innings === 1 ? match.teamB : match.teamA;

  const teamBatPool = players.filter((p) => p.team === battingTeam);
  const teamBowlPool = players.filter((p) => p.team === bowlingTeam);

  const batters = teamBatPool.filter((p) =>
    ["batter", "allrounder", "wicketkeeper"].includes(p.role?.toLowerCase())
  );
  const bowlers = teamBowlPool.filter((p) =>
    ["bowler", "allrounder"].includes(p.role?.toLowerCase())
  );

  return {
    batters: batters.length > 0 ? batters : teamBatPool.length > 0 ? teamBatPool : players,
    bowlers: bowlers.length > 0 ? bowlers : teamBowlPool.length > 0 ? teamBowlPool : players,
  };
}

export function generateRandomBall(match, players = [], nextPos) {
  const { batters, bowlers } = selectLineups(match, players, nextPos.innings);

  const batterName =
    batters.length > 0 ? pickRandom(batters).name : `${match.teamA} Batter`;
  const bowlerName =
    bowlers.length > 0 ? pickRandom(bowlers).name : `${match.teamB} Bowler`;

  const roll = Math.random();
  let runsBat = 0;
  let extras = 0;
  let extraType = null;
  let isLegal = true;
  let isWicket = false;
  let wicketType = null;

  if (roll < 0.28) {
    runsBat = 0;
  } else if (roll < 0.58) {
    runsBat = 1;
  } else if (roll < 0.68) {
    runsBat = 2;
  } else if (roll < 0.70) {
    runsBat = 3;
  } else if (roll < 0.81) {
    runsBat = 4;
  } else if (roll < 0.87) {
    runsBat = 6;
  } else if (roll < 0.92) {
    isWicket = true;
    wicketType = pickRandom(WICKET_TYPES);
  } else if (roll < 0.96) {
    extras = 1;
    extraType = "wide";
    isLegal = false;
  } else if (roll < 0.98) {
    extras = 1;
    extraType = "noball";
    isLegal = false;
    runsBat = pickRandom([0, 1, 2, 4, 6]);
  } else {
    extras = pickRandom([1, 2]);
    extraType = pickRandom(["bye", "legbye"]);
    isLegal = true;
  }

  const totalRuns = runsBat + extras;
  const eventText = buildEventText({
    runsBat,
    extras,
    extraType,
    isWicket,
    wicketType,
  });

  return {
    isLegal,
    runsBat,
    extras,
    extraType,
    totalRuns,
    isWicket,
    wicketType,
    batterName,
    bowlerName,
    commentary: null,
    eventText,
  };
}

function normalizeCustomBall(match, players, nextPos, customInput) {
  const { batters, bowlers } = selectLineups(match, players, nextPos.innings);

  const extraType = customInput.extraType ?? null;
  const isLegal = extraType !== "wide" && extraType !== "noball";
  const runsBat = Number(customInput.runsBat ?? 0);
  const extras =
    customInput.extras !== undefined
      ? Number(customInput.extras)
      : extraType === "wide" || extraType === "noball"
        ? 1
        : 0;
  const isWicket = Boolean(customInput.isWicket ?? false);
  const wicketType = isWicket ? (customInput.wicketType || "Out") : null;

  const batterName =
    customInput.batterName ||
    (batters.length > 0 ? pickRandom(batters).name : `${match.teamA} Batter`);
  const bowlerName =
    customInput.bowlerName ||
    (bowlers.length > 0 ? pickRandom(bowlers).name : `${match.teamB} Bowler`);

  const totalRuns = runsBat + extras;
  const eventText = buildEventText({
    runsBat,
    extras,
    extraType,
    isWicket,
    wicketType,
  });

  return {
    isLegal,
    runsBat,
    extras,
    extraType,
    totalRuns,
    isWicket,
    wicketType,
    batterName,
    bowlerName,
    commentary: null,
    eventText,
  };
}

async function persistBallWithLock(matchId, customInput) {
  let lastError;

  for (let attempt = 1; attempt <= MAX_TX_RETRIES; attempt += 1) {
    try {
      // Fetch static match metadata and players outside the row-lock transaction to minimize lock duration.
      const matchMeta = await prisma.match.findUnique({
        where: { id: matchId },
        include: { players: true },
      });

      if (!matchMeta) {
        const notFound = new Error(`Match "${matchId}" not found`);
        notFound.statusCode = 404;
        throw notFound;
      }

      const { ball, updatedMatch, existingBalls } = await prisma.$transaction(
        async (tx) => {
          // Lock the Match row (ReadCommitted + FOR UPDATE works cleanly on Neon PgBouncer without Serializable 40001 storms).
          const lockedRows = await tx.$queryRaw`
            SELECT id, "lastSeq", "currentInnings"
            FROM "Match"
            WHERE id = ${matchId}
            FOR UPDATE
          `;

          if (!lockedRows || lockedRows.length === 0) {
            const notFound = new Error(`Match "${matchId}" not found`);
            notFound.statusCode = 404;
            throw notFound;
          }

          const locked = lockedRows[0];
          const currentLastSeq = Number(locked.lastSeq ?? 0);
          const currentInnings = Number(locked.currentInnings ?? 1);

          const priorBalls = await tx.ball.findMany({
            where: { matchId },
            orderBy: { seq: "asc" },
            select: {
              seq: true,
              innings: true,
              over: true,
              ballInOver: true,
              isLegal: true,
              runsBat: true,
              extras: true,
              extraType: true,
              totalRuns: true,
              isWicket: true,
              wicketType: true,
              batterName: true,
              bowlerName: true,
            },
          });

          const nextPos = getNextBallPosition(priorBalls, currentInnings);
          const nextSeq = currentLastSeq + 1;

          const delivery =
            customInput && Object.keys(customInput).length > 0
              ? normalizeCustomBall(matchMeta, matchMeta.players, nextPos, customInput)
              : generateRandomBall(matchMeta, matchMeta.players, nextPos);

          const createdBall = await tx.ball.create({
            data: {
              matchId,
              seq: nextSeq,
              innings: nextPos.innings,
              over: nextPos.over,
              ballInOver: nextPos.ballInOver,
              ...delivery,
            },
          });

          const matchAfter = await tx.match.update({
            where: { id: matchId },
            data: {
              lastSeq: nextSeq,
              currentInnings: nextPos.innings,
            },
          });

          return {
            ball: createdBall,
            updatedMatch: matchAfter,
            existingBalls: priorBalls,
          };
        },
        TX_OPTIONS
      );

      // Compute scorecard and emit event after commit so the DB row lock is released immediately.
      const scorecard = computeScorecard([...existingBalls, ball], updatedMatch);
      const result = { ball, match: updatedMatch, scorecard };
      emitBallRecorded(result);
      return result;
    } catch (err) {
      if (err?.statusCode === 404) {
        throw err;
      }

      lastError = err;
      const transientDb = isTransientDbError(err);
      const isRetryable =
        transientDb ||
        err?.code === "P2034" ||
        err?.code === "P2002" ||
        err?.code === "P2028";

      if (isRetryable && attempt < MAX_TX_RETRIES) {
        await sleep(transientDb ? 400 * attempt : 150 * attempt);
        continue;
      }

      if (transientDb) {
        throw toControlledDbError(err);
      }

      throw err;
    }
  }

  throw isTransientDbError(lastError) ? toControlledDbError(lastError) : lastError;
}

export function recordBall(matchId, customInput = null) {
  return enqueueForMatch(matchId, () => persistBallWithLock(matchId, customInput));
}
