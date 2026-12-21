import { performance } from "node:perf_hooks";
import WebSocket from "ws";

const CLIENT_COUNT = 50;
const MAX_SPREAD_MS = 1000;
const OVERALL_TIMEOUT_MS = 45_000;
const WS_URL =
  process.env.WS_URL || "ws://localhost:4000/ws?matchId=demo&since=0";

const ALLOWED_OTHER_TYPES = new Set([
  "commentary",
  "chat",
  "leaderboard",
  "ping",
  "pong",
  "ack",
]);

function isValidBallMessage(msg) {
  return (
    msg?.type === "ball" &&
    typeof msg.seq === "number" &&
    Number.isInteger(msg.seq) &&
    msg.seq > 0 &&
    typeof msg.matchId === "string" &&
    msg.matchId.length > 0 &&
    msg.ball !== null &&
    typeof msg.ball === "object" &&
    msg.scorecard !== null &&
    typeof msg.scorecard === "object"
  );
}

function buildReconnectUrl(baseUrl, sinceSeq) {
  const url = new URL(baseUrl);
  url.searchParams.set("since", String(sinceSeq));
  return url.toString();
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function printSummary(checks) {
  const colName = 38;
  const colStatus = 8;
  const sep = "-".repeat(colName + colStatus + 42);

  console.log("\n" + sep);
  console.log(
    `${"Check".padEnd(colName)} | ${"Status".padEnd(colStatus)} | Details`
  );
  console.log(sep);

  for (const c of checks) {
    const status = c.pass ? "PASS" : "FAIL";
    console.log(`${c.name.padEnd(colName)} | ${status.padEnd(colStatus)} | ${c.details}`);
  }

  console.log(sep);
  const allPassed = checks.every((c) => c.pass);
  console.log(`OVERALL: ${allPassed ? "PASS" : "FAIL"}\n`);
  return allPassed;
}

async function run() {
  const checks = [];
  const clients = [];
  const arrivalsBySeq = new Map(); // seq -> Map(clientIdx -> timestampMs)
  let invalidMessages = 0;
  let seqOrderErrors = 0;
  const otherTypeCounts = new Map();
  let maxSeenSeq = 0;
  let liveBroadcastTargetSeq = null;
  let liveBroadcastWaiter = null;
  let overallTimer = null;

  const closeAll = () => {
    for (const c of clients) {
      if (c.ws.readyState === WebSocket.OPEN || c.ws.readyState === WebSocket.CONNECTING) {
        c.ws.close();
      }
    }
  };

  try {
    const timeoutPromise = new Promise((_, reject) => {
      overallTimer = setTimeout(() => {
        reject(new Error(`Test timed out after ${OVERALL_TIMEOUT_MS}ms`));
      }, OVERALL_TIMEOUT_MS);
    });

    const testPromise = (async () => {
      // 1. Connect 50 concurrent WebSocket clients.
      const openPromises = [];
      for (let i = 0; i < CLIENT_COUNT; i += 1) {
        const ws = new WebSocket(WS_URL);
        const state = {
          index: i,
          ws,
          lastSeq: 0,
          receivedCount: 0,
          error: null,
        };
        clients.push(state);

        openPromises.push(
          new Promise((resolve, reject) => {
            ws.once("open", resolve);
            ws.once("error", (err) => {
              state.error = err.message;
              reject(err);
            });
          })
        );

        ws.on("message", (data) => {
          const arrivalTs = performance.now();
          let msg;
          try {
            msg = JSON.parse(data.toString());
          } catch {
            invalidMessages += 1;
            return;
          }

          if (ALLOWED_OTHER_TYPES.has(msg?.type)) {
            otherTypeCounts.set(
              msg.type,
              (otherTypeCounts.get(msg.type) ?? 0) + 1
            );
            return;
          }

          if (!isValidBallMessage(msg)) {
            invalidMessages += 1;
            return;
          }

          if (msg.seq <= state.lastSeq) {
            seqOrderErrors += 1;
          } else {
            state.lastSeq = msg.seq;
          }
          state.receivedCount += 1;

          if (msg.seq > maxSeenSeq) {
            maxSeenSeq = msg.seq;
          }

          let seqMap = arrivalsBySeq.get(msg.seq);
          if (!seqMap) {
            seqMap = new Map();
            arrivalsBySeq.set(msg.seq, seqMap);
          }
          if (!seqMap.has(state.index)) {
            seqMap.set(state.index, arrivalTs);
          }

          if (
            liveBroadcastTargetSeq !== null &&
            msg.seq >= liveBroadcastTargetSeq &&
            seqMap.size === CLIENT_COUNT &&
            liveBroadcastWaiter
          ) {
            const resolve = liveBroadcastWaiter;
            liveBroadcastWaiter = null;
            resolve(msg.seq);
          }
        });
      }

      await Promise.all(openPromises);
      checks.push({
        name: "50 concurrent WS connections open",
        pass: clients.every((c) => c.ws.readyState === WebSocket.OPEN),
        details: `${clients.filter((c) => c.ws.readyState === WebSocket.OPEN).length}/${CLIENT_COUNT} open`,
      });

      // Allow initial replay burst to finish on all 50 clients so we measure a genuine live broadcast.
      const syncDeadline = performance.now() + 10_000;
      await delay(500);
      while (performance.now() < syncDeadline) {
        if (clients.every((c) => c.lastSeq === maxSeenSeq)) {
          break;
        }
        await delay(150);
      }
      const baselineSeq = maxSeenSeq;
      liveBroadcastTargetSeq = baselineSeq + 1;

      // 2. Wait for next live ball to reach all 50 clients.
      const broadcastSeq = await new Promise((resolve) => {
        // Check if it already reached all 50 clients during baseline settle.
        for (const [seq, seqMap] of arrivalsBySeq.entries()) {
          if (seq >= liveBroadcastTargetSeq && seqMap.size === CLIENT_COUNT) {
            resolve(seq);
            return;
          }
        }
        liveBroadcastWaiter = resolve;
      });

      const seqArrivals = Array.from(arrivalsBySeq.get(broadcastSeq).values());
      const minTs = Math.min(...seqArrivals);
      const maxTs = Math.max(...seqArrivals);
      const spreadMs = Number((maxTs - minTs).toFixed(2));

      checks.push({
        name: "All 50 received live ball broadcast",
        pass: seqArrivals.length === CLIENT_COUNT,
        details: `seq=${broadcastSeq} (${seqArrivals.length}/${CLIENT_COUNT} clients)`,
      });

      checks.push({
        name: `Delivery spread <= ${MAX_SPREAD_MS}ms`,
        pass: spreadMs <= MAX_SPREAD_MS,
        details: `${spreadMs}ms`,
      });

      // 3. Reconnect replay test: disconnect client 0, wait for 2 more balls, reconnect.
      const targetClient = clients[0];
      const disconnectSeq = targetClient.lastSeq;
      const closedPromise = new Promise((resolve) => {
        targetClient.ws.once("close", resolve);
      });
      targetClient.ws.close();
      await closedPromise;

      const waitUntilSeq = disconnectSeq + 2;
      while (maxSeenSeq < waitUntilSeq) {
        await delay(200);
      }
      const expectedLatestSeq = maxSeenSeq;

      const replayedSeqs = [];
      let replayInvalid = 0;

      const reconnectUrl = buildReconnectUrl(WS_URL, disconnectSeq);
      await new Promise((resolve, reject) => {
        const ws = new WebSocket(reconnectUrl);
        clients[0].ws = ws;

        ws.on("error", reject);
        ws.on("message", (data) => {
          let msg;
          try {
            msg = JSON.parse(data.toString());
          } catch {
            replayInvalid += 1;
            return;
          }

          if (ALLOWED_OTHER_TYPES.has(msg?.type)) {
            otherTypeCounts.set(
              msg.type,
              (otherTypeCounts.get(msg.type) ?? 0) + 1
            );
            return;
          }

          if (!isValidBallMessage(msg)) {
            replayInvalid += 1;
            return;
          }

          replayedSeqs.push(msg.seq);
          if (msg.seq >= expectedLatestSeq) {
            resolve();
          }
        });
      });

      const expectedReplay = [];
      for (let s = disconnectSeq + 1; s <= replayedSeqs[replayedSeqs.length - 1]; s += 1) {
        expectedReplay.push(s);
      }

      const replayExactMatch =
        replayInvalid === 0 &&
        replayedSeqs.length >= 2 &&
        replayedSeqs.length === expectedReplay.length &&
        replayedSeqs.every((seq, idx) => seq === expectedReplay[idx]);

      checks.push({
        name: "Reconnect replay (no gaps/dupes)",
        pass: replayExactMatch,
        details: `since=${disconnectSeq} -> received [${replayedSeqs.join(", ")}]`,
      });

      const otherSummary =
        otherTypeCounts.size > 0
          ? Array.from(otherTypeCounts.entries())
              .map(([type, count]) => `${type}=${count}`)
              .join(", ")
          : "none";

      checks.push({
        name: "Valid JSON & ball message schema",
        pass: invalidMessages === 0 && replayInvalid === 0,
        details: `invalid=${invalidMessages + replayInvalid} (other: ${otherSummary})`,
      });

      checks.push({
        name: "Strictly increasing seq on all clients",
        pass: seqOrderErrors === 0,
        details: `orderErrors=${seqOrderErrors}`,
      });
    })();

    await Promise.race([testPromise, timeoutPromise]);
  } catch (err) {
    checks.push({
      name: "Test execution",
      pass: false,
      details: err.message,
    });
  } finally {
    if (overallTimer) clearTimeout(overallTimer);
    closeAll();
  }

  const allPassed = printSummary(checks);
  process.exit(allPassed ? 0 : 1);
}

void run();
