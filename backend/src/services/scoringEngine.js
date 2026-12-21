const MAX_LEGAL_BALLS_PER_INNINGS = 120; // 20 overs
const MAX_WICKETS_PER_INNINGS = 10;

function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function getCurrentCycleBalls(balls) {
  if (!Array.isArray(balls) || balls.length === 0) {
    return { cycleBalls: [], cycleCount: 1 };
  }

  let startIndex = 0;
  let cycleCount = 1;

  for (let i = 1; i < balls.length; i += 1) {
    // A transition from innings 2 back to innings 1 starts a new looped demo match cycle.
    if (balls[i - 1].innings === 2 && balls[i].innings === 1) {
      startIndex = i;
      cycleCount += 1;
    }
  }

  return {
    cycleBalls: balls.slice(startIndex),
    cycleCount,
  };
}

function summarizeInnings(inningsBalls) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  const batters = new Map();
  const bowlers = new Map();

  for (const ball of inningsBalls) {
    const totalRuns = Number(ball.totalRuns ?? 0);
    const runsBat = Number(ball.runsBat ?? 0);
    const isLegal = Boolean(ball.isLegal);
    const isWicket = Boolean(ball.isWicket);
    const extraType = ball.extraType ? String(ball.extraType).toLowerCase() : null;
    const wicketType = ball.wicketType ? String(ball.wicketType).toLowerCase() : null;

    runs += totalRuns;
    if (isWicket) wickets += 1;
    if (isLegal) legalBalls += 1;

    if (ball.batterName) {
      const b = batters.get(ball.batterName) ?? {
        name: ball.batterName,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        outs: 0,
      };
      b.runs += runsBat;
      if (extraType !== "wide") b.balls += 1;
      if (runsBat === 4) b.fours += 1;
      if (runsBat === 6) b.sixes += 1;
      if (isWicket) b.outs += 1;
      batters.set(ball.batterName, b);
    }

    if (ball.bowlerName) {
      const bw = bowlers.get(ball.bowlerName) ?? {
        name: ball.bowlerName,
        legalBalls: 0,
        oversText: "0.0",
        runsConceded: 0,
        wickets: 0,
      };
      if (isLegal) bw.legalBalls += 1;
      if (extraType !== "bye" && extraType !== "legbye") {
        bw.runsConceded += totalRuns;
      }
      if (isWicket && wicketType !== "run out") {
        bw.wickets += 1;
      }
      bw.oversText = formatOvers(bw.legalBalls);
      bowlers.set(ball.bowlerName, bw);
    }
  }

  const runRate =
    legalBalls === 0 ? 0 : Number(((runs / legalBalls) * 6).toFixed(2));

  return {
    runs,
    wickets,
    legalBalls,
    oversText: formatOvers(legalBalls),
    runRate,
    batterStats: Array.from(batters.values()),
    bowlerStats: Array.from(bowlers.values()),
  };
}

export function computeScorecard(balls = [], match = null) {
  const { cycleBalls, cycleCount } = getCurrentCycleBalls(balls);

  const innings1Balls = cycleBalls.filter((b) => b.innings === 1);
  const innings2Balls = cycleBalls.filter((b) => b.innings === 2);

  const innings1 = summarizeInnings(innings1Balls);
  const innings2 = summarizeInnings(innings2Balls);

  const lastBall = balls.length > 0 ? balls[balls.length - 1] : null;
  const activeInnings =
    match?.currentInnings === 1 || match?.currentInnings === 2
      ? match.currentInnings
      : lastBall?.innings === 2
        ? 2
        : 1;
  const current = activeInnings === 2 ? innings2 : innings1;

  return {
    currentInnings: activeInnings,
    cycleCount,
    lastSeq: lastBall ? lastBall.seq : (match?.lastSeq ?? 0),
    target: activeInnings === 2 ? innings1.runs + 1 : null,
    runs: current.runs,
    wickets: current.wickets,
    legalBalls: current.legalBalls,
    oversText: current.oversText,
    runRate: current.runRate,
    batterStats: current.batterStats,
    bowlerStats: current.bowlerStats,
    innings: {
      1: innings1,
      2: innings2,
    },
  };
}

export function getNextBallPosition(balls = [], currentInnings = 1) {
  const initialInnings = currentInnings === 2 ? 2 : 1;
  const { cycleBalls } = getCurrentCycleBalls(balls);

  if (cycleBalls.length === 0) {
    return {
      innings: initialInnings,
      over: 1,
      ballInOver: 1,
    };
  }

  const lastBall = cycleBalls[cycleBalls.length - 1];
  const activeInnings = lastBall.innings === 2 ? 2 : 1;
  const activeBalls = cycleBalls.filter((b) => b.innings === activeInnings);

  const legalBalls = activeBalls.reduce(
    (count, b) => count + (b.isLegal ? 1 : 0),
    0
  );
  const wickets = activeBalls.reduce(
    (count, b) => count + (b.isWicket ? 1 : 0),
    0
  );

  const isInningsComplete =
    legalBalls >= MAX_LEGAL_BALLS_PER_INNINGS ||
    wickets >= MAX_WICKETS_PER_INNINGS;

  if (isInningsComplete) {
    return {
      innings: activeInnings === 1 ? 2 : 1,
      over: 1,
      ballInOver: 1,
    };
  }

  return {
    innings: activeInnings,
    over: Math.floor(legalBalls / 6) + 1,
    ballInOver: (legalBalls % 6) + 1,
  };
}
