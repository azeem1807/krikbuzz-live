import assert from "node:assert/strict";
import { describe, it } from "node:test";

const API_URL = (process.env.API_URL || "http://localhost:4000").replace(/\/+$/, "");

async function req(path, { method = "GET", token = null, body = undefined } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe("Krikbuzz Live API Contract", () => {
  const uniqueEmail = `contract-fan-${Date.now()}@example.com`;
  let fanToken = null;
  let adminToken = null;

  it("GET /api/health returns ok", async () => {
    const { status, data } = await req("/api/health");
    assert.equal(status, 200);
    assert.equal(data.status, "ok");
  });

  it("POST /api/auth/signup creates fan account even when role=admin is sent", async () => {
    const { status, data } = await req("/api/auth/signup", {
      method: "POST",
      body: {
        name: "Contract Test Fan",
        email: uniqueEmail,
        password: "Password123",
        role: "admin",
      },
    });
    assert.equal(status, 201);
    assert.ok(data.token);
    assert.equal(data.user.role, "fan");
    fanToken = data.token;
  });

  it("POST /api/auth/signup rejects duplicate email with 409", async () => {
    const { status } = await req("/api/auth/signup", {
      method: "POST",
      body: {
        name: "Duplicate Fan",
        email: uniqueEmail,
        password: "Password123",
      },
    });
    assert.equal(status, 409);
  });

  it("POST /api/auth/login logs in seeded admin and rejects bad password", async () => {
    const bad = await req("/api/auth/login", {
      method: "POST",
      body: { email: "admin@krikbuzz.live", password: "WrongPassword" },
    });
    assert.equal(bad.status, 401);

    const ok = await req("/api/auth/login", {
      method: "POST",
      body: { email: "admin@krikbuzz.live", password: "Admin@123" },
    });
    assert.equal(ok.status, 200);
    assert.ok(ok.data.token);
    assert.equal(ok.data.user.role, "admin");
    adminToken = ok.data.token;
  });

  it("POST /api/matches/demo/simulate enforces admin RBAC (403 fan, 201 admin)", async () => {
    const fanAttempt = await req("/api/matches/demo/simulate", {
      method: "POST",
      token: fanToken,
      body: { runsBat: 4 },
    });
    assert.equal(fanAttempt.status, 403);

    const adminAttempt = await req("/api/matches/demo/simulate", {
      method: "POST",
      token: adminToken,
      body: { runsBat: 4 },
    });
    assert.equal(adminAttempt.status, 201);
    assert.ok(adminAttempt.data.ball);
    assert.ok(adminAttempt.data.scorecard);
    assert.equal(adminAttempt.data.ball.runsBat, 4);
  });

  it("GET /api/matches returns demo match with computed scorecard", async () => {
    const { status, data } = await req("/api/matches");
    assert.equal(status, 200);
    assert.ok(Array.isArray(data.matches));
    const demo = data.matches.find((m) => m.id === "demo");
    assert.ok(demo);
    assert.ok(demo.scorecard);
    assert.equal(typeof demo.scorecard.runs, "number");
    assert.equal(typeof demo.scorecard.oversText, "string");
  });

  it("GET /api/matches/demo/balls?since=<n> returns only strictly newer ordered balls", async () => {
    const allRes = await req("/api/matches/demo/balls");
    assert.equal(allRes.status, 200);
    assert.ok(Array.isArray(allRes.data.balls));
    assert.ok(allRes.data.balls.length >= 1);

    const cutoffSeq = Math.max(0, allRes.data.balls[allRes.data.balls.length - 1].seq - 1);
    const sinceRes = await req(`/api/matches/demo/balls?since=${cutoffSeq}`);
    assert.equal(sinceRes.status, 200);
    assert.ok(sinceRes.data.balls.length >= 1);

    let prev = cutoffSeq;
    for (const ball of sinceRes.data.balls) {
      assert.ok(ball.seq > prev);
      prev = ball.seq;
    }
  });

  it("POST /api/matches/demo/predictions enforces over lock (409) and duplicate lock (409)", async () => {
    // Derive current innings/over dynamically from the live scorecard so this test never drifts.
    const matchesRes = await req("/api/matches");
    assert.equal(matchesRes.status, 200);
    const demo = matchesRes.data.matches.find((m) => m.id === "demo");
    assert.ok(demo?.scorecard);

    const liveInnings = demo.scorecard.currentInnings;
    const liveOver = Math.floor(demo.scorecard.legalBalls / 6) + 1;

    const locked = await req("/api/matches/demo/predictions", {
      method: "POST",
      token: fanToken,
      body: { innings: liveInnings, over: liveOver, bucket: "0-5" },
    });
    assert.equal(locked.status, 409);

    // Pick a comfortably future unlocked over so background simulator ticks cannot race this assertion.
    const targetInnings = liveOver >= 19 && liveInnings === 1 ? 2 : liveInnings;
    const targetOver =
      liveOver >= 19 && liveInnings === 1 ? 1 : liveOver + 2;

    const first = await req("/api/matches/demo/predictions", {
      method: "POST",
      token: fanToken,
      body: { innings: targetInnings, over: targetOver, bucket: "6-10" },
    });
    assert.equal(first.status, 201);
    assert.ok(first.data.prediction);

    const dup = await req("/api/matches/demo/predictions", {
      method: "POST",
      token: fanToken,
      body: { innings: targetInnings, over: targetOver, bucket: "11+" },
    });
    assert.equal(dup.status, 409);
  });

  it("GET /api/matches/demo/leaderboard returns array shape", async () => {
    const { status, data } = await req("/api/matches/demo/leaderboard");
    assert.equal(status, 200);
    assert.ok(Array.isArray(data.leaderboard));
  });

  it("POST /api/matches/demo/chat blocks abuse (422) and enforces rate limit (429)", async () => {
    const abuse = await req("/api/matches/demo/chat", {
      method: "POST",
      token: fanToken,
      body: { text: "you are an asshole" },
    });
    assert.equal(abuse.status, 422);
    assert.ok(abuse.data.reason);

    // Send messages until the 5/10s sliding-window rate limit fires (abuse attempt already consumed slot 1).
    let saw429 = false;
    for (let i = 0; i < 6; i += 1) {
      const res = await req("/api/matches/demo/chat", {
        method: "POST",
        token: fanToken,
        body: { text: `Great match shot #${i + 1}!` },
      });
      if (res.status === 429) {
        saw429 = true;
        break;
      }
      assert.equal(res.status, 201);
      assert.ok(res.data.message);
    }
    assert.equal(saw429, true, "Expected HTTP 429 after exceeding 5 messages in 10s");
  });

  it("POST /api/matches/demo/ask returns grounded answer string", async () => {
    const { status, data } = await req("/api/matches/demo/ask", {
      method: "POST",
      body: { question: "What is the current run rate?" },
    });
    assert.equal(status, 200);
    assert.equal(typeof data.answer, "string");
    assert.ok(data.answer.length > 0);
  });
});
