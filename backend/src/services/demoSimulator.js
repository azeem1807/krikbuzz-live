import { recordBall } from "./ballService.js";

const DEFAULT_INTERVAL_MS = 3000;

let intervalId = null;
let isTicking = false;
let warnedMissingDemo = false;

function getIntervalMs() {
  const raw = Number(process.env.DEMO_BALL_INTERVAL_MS);
  if (Number.isFinite(raw) && raw >= 250) {
    return raw;
  }
  return DEFAULT_INTERVAL_MS;
}

async function runTick() {
  if (isTicking) return;
  isTicking = true;

  try {
    const { ball } = await recordBall("demo");
    warnedMissingDemo = false;
    console.log(
      `[demoSimulator] seq=${ball.seq} ${ball.innings}.${ball.over}.${ball.ballInOver} ${ball.eventText}`
    );
  } catch (err) {
    if (err?.statusCode === 404) {
      if (!warnedMissingDemo) {
        console.warn(
          '[demoSimulator] Match "demo" not found. Run `npm run prisma:seed` in backend/ to start live simulation.'
        );
        warnedMissingDemo = true;
      }
      return;
    }
    console.error("[demoSimulator] Tick failed:", err.message);
  } finally {
    isTicking = false;
  }
}

export function startDemoSimulator() {
  if (intervalId !== null) return;

  const intervalMs = getIntervalMs();
  console.log(
    `[demoSimulator] Starting always-live demo simulator (${intervalMs}ms interval)`
  );

  intervalId = setInterval(() => {
    void runTick();
  }, intervalMs);
}

export function stopDemoSimulator() {
  if (intervalId === null) return;

  clearInterval(intervalId);
  intervalId = null;
  isTicking = false;
  console.log("[demoSimulator] Stopped");
}
