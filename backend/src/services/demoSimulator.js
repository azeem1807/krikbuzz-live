import { isTransientDbError, recordBall } from "./ballService.js";

const DEFAULT_INTERVAL_MS = 3000;
const MAX_BACKOFF_MS = 30_000;

let timerId = null;
let isRunning = false;
let isTicking = false;
let consecutiveDbErrors = 0;
let warnedMissingDemo = false;

function getIntervalMs() {
  const raw = Number(process.env.DEMO_BALL_INTERVAL_MS);
  if (Number.isFinite(raw) && raw >= 250) {
    return raw;
  }
  return DEFAULT_INTERVAL_MS;
}

function scheduleNext(delayMs) {
  if (!isRunning) return;
  if (timerId !== null) {
    clearTimeout(timerId);
  }
  timerId = setTimeout(() => {
    void runTick();
  }, delayMs);
}

async function runTick() {
  if (!isRunning || isTicking) return;
  isTicking = true;

  const baseInterval = getIntervalMs();
  let nextDelay = baseInterval;

  try {
    const { ball } = await recordBall("demo");
    consecutiveDbErrors = 0;
    warnedMissingDemo = false;
    console.log(
      `[demoSimulator] seq=${ball.seq} ${ball.innings}.${ball.over}.${ball.ballInOver} ${ball.eventText}`
    );
  } catch (err) {
    if (err?.statusCode === 404) {
      consecutiveDbErrors = 0;
      if (!warnedMissingDemo) {
        console.warn(
          '[demoSimulator] Match "demo" not found. Run `npm run prisma:seed` in backend/ to start live simulation.'
        );
        warnedMissingDemo = true;
      }
    } else if (isTransientDbError(err)) {
      consecutiveDbErrors += 1;
      nextDelay = Math.min(
        MAX_BACKOFF_MS,
        baseInterval * 2 ** Math.min(consecutiveDbErrors, 4)
      );
      const code = err?.code || err?.errorCode || err?.name || "DB_INIT";
      console.warn(
        `[demoSimulator] Transient DB error (${code}); backing off ${nextDelay}ms (attempt #${consecutiveDbErrors})`
      );
    } else {
      console.error("[demoSimulator] Tick failed:", err?.message || err);
    }
  } finally {
    isTicking = false;
    scheduleNext(nextDelay);
  }
}

export function startDemoSimulator() {
  if (isRunning) return;

  isRunning = true;
  consecutiveDbErrors = 0;
  const intervalMs = getIntervalMs();
  console.log(
    `[demoSimulator] Starting always-live demo simulator (${intervalMs}ms interval)`
  );
  scheduleNext(intervalMs);
}

export function stopDemoSimulator() {
  isRunning = false;
  isTicking = false;
  consecutiveDbErrors = 0;

  if (timerId !== null) {
    clearTimeout(timerId);
    timerId = null;
  }
  console.log("[demoSimulator] Stopped");
}
