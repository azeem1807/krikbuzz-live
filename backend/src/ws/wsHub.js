import { WebSocket, WebSocketServer } from "ws";
import { prisma } from "../config/prisma.js";
import { onBallRecorded } from "../services/ballEvents.js";
import { computeScorecard } from "../services/scoringEngine.js";

const HEARTBEAT_INTERVAL_MS = 30_000;
const WS_CLOSE_POLICY_VIOLATION = 1008;

/** @type {Map<string, Set<{ ws: WebSocket, matchId: string, isSyncing: boolean, buffer: Array<{ seq: number, raw: string }>, lastSentSeq: number }>>} */
const rooms = new Map();

let wss = null;
let heartbeatTimer = null;
let unsubscribeBallEvents = null;

function getOrCreateRoom(matchId) {
  let room = rooms.get(matchId);
  if (!room) {
    room = new Set();
    rooms.set(matchId, room);
  }
  return room;
}

function removeClient(client) {
  const room = rooms.get(client.matchId);
  if (!room) return;
  room.delete(client);
  if (room.size === 0) {
    rooms.delete(client.matchId);
  }
}

function serializeBallEvent({ ball, scorecard }) {
  return JSON.stringify({
    type: "ball",
    seq: ball.seq,
    matchId: ball.matchId,
    ball,
    scorecard,
  });
}

function handleRecordedBall(payload) {
  const matchId = payload?.ball?.matchId;
  if (!matchId) return;

  const room = rooms.get(matchId);
  if (!room || room.size === 0) return;

  // Serialize once per broadcast for fast fan-out across 50+ concurrent clients.
  const raw = serializeBallEvent(payload);
  const seq = payload.ball.seq;

  for (const client of room) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;

    if (client.isSyncing) {
      client.buffer.push({ seq, raw });
    } else if (seq > client.lastSentSeq) {
      client.ws.send(raw);
      client.lastSentSeq = seq;
    }
  }
}

export function broadcastToMatch(matchId, payload) {
  const room = rooms.get(matchId);
  if (!room || room.size === 0) return;

  const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
  for (const client of room) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
}

function parseConnectionParams(reqUrl) {
  const url = new URL(reqUrl ?? "", "http://localhost");
  const matchId = url.searchParams.get("matchId")?.trim();

  if (!matchId) {
    return { error: "Missing required query parameter: matchId" };
  }

  const sinceRaw = url.searchParams.get("since");
  let since = -1;

  if (sinceRaw !== null && sinceRaw.trim() !== "") {
    const parsed = Number(sinceRaw.trim());
    if (!Number.isInteger(parsed) || parsed < -1) {
      return { error: "Query parameter 'since' must be an integer >= -1" };
    }
    since = parsed;
  }

  return { matchId, since };
}

async function replayMissedBalls(client, since) {
  try {
    const match = await prisma.match.findUnique({
      where: { id: client.matchId },
    });

    if (!match) {
      removeClient(client);
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.close(
          WS_CLOSE_POLICY_VIOLATION,
          `Match "${client.matchId}" not found`
        );
      }
      return;
    }

    const allBalls = await prisma.ball.findMany({
      where: { matchId: client.matchId },
      orderBy: { seq: "asc" },
    });

    if (client.ws.readyState !== WebSocket.OPEN) {
      removeClient(client);
      return;
    }

    let cycleStart = 0;
    for (let i = 0; i < allBalls.length; i += 1) {
      const ball = allBalls[i];
      if (i > 0 && allBalls[i - 1].innings === 2 && ball.innings === 1) {
        cycleStart = i;
      }

      if (ball.seq <= since || ball.seq <= client.lastSentSeq) {
        continue;
      }

      const scorecard = computeScorecard(allBalls.slice(cycleStart, i + 1), {
        ...match,
        currentInnings: ball.innings,
        lastSeq: ball.seq,
      });

      const raw = serializeBallEvent({ ball, scorecard });
      if (client.ws.readyState !== WebSocket.OPEN) {
        removeClient(client);
        return;
      }

      client.ws.send(raw);
      client.lastSentSeq = ball.seq;
    }

    // Flush any live balls buffered while the DB replay query ran (zero gaps, zero duplicates).
    if (client.buffer.length > 0) {
      client.buffer.sort((a, b) => a.seq - b.seq);
      for (const item of client.buffer) {
        if (client.ws.readyState !== WebSocket.OPEN) {
          removeClient(client);
          return;
        }
        if (item.seq > client.lastSentSeq) {
          client.ws.send(item.raw);
          client.lastSentSeq = item.seq;
        }
      }
      client.buffer.length = 0;
    }

    client.isSyncing = false;
  } catch (err) {
    console.error(`[wsHub] Replay error for match "${client.matchId}":`, err.message);
    removeClient(client);
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.close(1011, "Internal replay error");
    }
  }
}

export function initWebSocketHub(httpServer) {
  if (wss) return wss;

  wss = new WebSocketServer({ server: httpServer, path: "/ws" });
  unsubscribeBallEvents = onBallRecorded(handleRecordedBall);

  wss.on("connection", (ws, req) => {
    const { matchId, since, error } = parseConnectionParams(req.url);
    if (error) {
      ws.close(WS_CLOSE_POLICY_VIOLATION, error);
      return;
    }

    ws.isAlive = true;
    ws.on("pong", () => {
      ws.isAlive = true;
    });

    const client = {
      ws,
      matchId,
      isSyncing: true,
      buffer: [],
      lastSentSeq: since,
    };

    getOrCreateRoom(matchId).add(client);

    ws.on("close", () => {
      removeClient(client);
    });

    ws.on("error", () => {
      removeClient(client);
    });

    void replayMissedBalls(client, since);
  });

  heartbeatTimer = setInterval(() => {
    if (!wss) return;
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);

  wss.on("close", () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  });

  console.log("[wsHub] WebSocket hub initialized on /ws");
  return wss;
}

export function closeWebSocketHub() {
  if (unsubscribeBallEvents) {
    unsubscribeBallEvents();
    unsubscribeBallEvents = null;
  }

  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }

  rooms.clear();

  if (wss) {
    const instance = wss;
    wss = null;
    for (const ws of instance.clients) {
      ws.terminate();
    }
    instance.close();
  }
}
