# Krikbuzz Live

A real-time cricket match centre built around the always-live `demo` match (India vs Australia — T20), featuring live ball-by-ball WebSocket updates, over predictions & leaderboard, AI-moderated fan chat, grounded AI Q&A (with voice input), and offline PWA scorecard caching.

## Tech Stack

- **Backend:** Node.js (ESM), Express 5, `ws` (WebSockets), Zod v4, JWT / `bcryptjs`
- **Database:** PostgreSQL (Neon / managed Postgres) with Prisma ORM (`v6`)
- **Frontend:** React 19, Vite 7, Tailwind CSS v3, `lucide-react`, PWA (`manifest.webmanifest` + `sw.js`)
- **AI:** Gemini (`@google/genai`, `gemini-2.5-flash`) with graceful deterministic fallbacks

## Project Structure

```text
krikbuzz-live/
├── backend/
│   ├── render.yaml             # Render Web Service deployment blueprint
│   ├── prisma/                 # Schema, migrations, seed.js
│   ├── scripts/test-ws-50.js   # 50-client concurrent WS load & reconnect replay test
│   ├── tests/contract.test.js  # Node built-in API contract test suite
│   └── src/                    # Express routes, scoring engine, WS hub, AI hooks
└── frontend/
    ├── public/                 # manifest.webmanifest, sw.js, icon.svg
    └── src/                    # Mobile-first React UI, WS hook, API client
```

## Local Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# Set DATABASE_URL, JWT_SECRET, and optional GEMINI_API_KEY in .env
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

Demo accounts created by `prisma:seed`:
- **Admin:** `admin@krikbuzz.live` / `Admin@123`
- **Fan:** `fan@krikbuzz.live` / `Fan@123`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Optional `frontend/.env`:
```env
VITE_API_URL=http://localhost:4000
VITE_WS_URL=ws://localhost:4000/ws
```

## Verification & Tests

Run against a live backend (`http://localhost:4000`):

```bash
# API contract tests (health, auth, RBAC, simulate, predictions, chat 422/429, ask)
cd backend
npm run test:contract

# 50-client concurrent WebSocket broadcast & gap-free reconnect replay test
node scripts/test-ws-50.js
```

Build the frontend bundle:

```bash
cd frontend
npm run build
```

## Deployment Prep

### Backend (Render / Railway)
Use [backend/render.yaml](backend/render.yaml) on Render (or equivalent on Railway):
- **Root Directory:** `backend`
- **Build Command:** `npm install && npx prisma generate && npx prisma migrate deploy`
- **Start Command:** `npm start`
- **Health Check:** `/api/health`
- **Required Env Vars:**
  - `PORT` (e.g. `4000` or platform-assigned)
  - `NODE_ENV=production`
  - `DATABASE_URL` (PostgreSQL connection string with `?sslmode=require`)
  - `JWT_SECRET` (strong random secret)
  - `GEMINI_API_KEY` (optional — enables live Gemini commentary, moderation, and Q&A; deterministic fallbacks apply if unset)
  - `DEMO_BALL_INTERVAL_MS=3000`

### Frontend (Vercel)
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Required Env Vars:**
  - `VITE_API_URL=https://<your-backend-host>`
  - `VITE_WS_URL=wss://<your-backend-host>/ws` (optional — automatically derived as `wss://.../ws` from `VITE_API_URL` if omitted)

### CORS Configuration
The backend currently enables `cors()` for quick local and preview access. For strict production deployments, restrict `cors()` in `backend/src/server.js` to your Vercel origin (e.g. `cors({ origin: process.env.FRONTEND_ORIGIN })`).

## Bonus Features
- **Voice "Ask the Match":** Uses the Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) for hands-free questions and `speechSynthesis` for optional read-aloud answers, with graceful fallback when unsupported.
- **Offline PWA Scorecard:** Registers a lightweight service worker (`public/sw.js`) to cache the app shell and persists the latest `demo` scorecard snapshot + recent deliveries in `localStorage` so fans can still inspect the score offline.

## Architecture Walkthrough Notes

1. **Gap-free reconnect replay:** Every `Ball` has a monotonically increasing `seq` assigned atomically inside a PostgreSQL transaction (`SELECT ... FOR UPDATE` on `"Match"` + `Serializable` isolation). On WebSocket connect with `?matchId=<id>&since=<lastSeq>`, `wsHub.js` joins the room with `isSyncing: true` *before* querying Prisma, buffers any live `ballEvents` emitted during the DB read, replays all rows where `seq > since` in ascending order, flushes buffered balls skipping `seq <= lastSentSeq`, and then flips to direct live streaming. The client tracks `lastSeq` monotonically and reconnects with exponential backoff—guaranteeing zero gaps and zero duplicates.
2. **Anti-hallucination grounding ("Ask the Match"):** `POST /api/matches/:id/ask` never lets the LLM query the DB or rely on memory. It computes exact scorecard metrics (`runs`, `wickets`, `overs`, `runRate`, `topScorer`, `topWicketTaker`, `batterStats`, `bowlerStats`, innings summaries, and last 12 balls) directly from PostgreSQL and passes that JSON snapshot to Gemini with a strict system instruction requiring refusal for anything not present in the JSON (weather, crowd, future predictions, historical records).
3. **Scaling to 100k concurrent fans (Redis Pub/Sub):** A single Node process handles thousands of sockets cleanly with single-pass JSON serialization, but horizontal scaling across multiple backend pods requires decoupling ingestion from fan-out:
   - Run a **single** leader/worker (or Postgres advisory lock) for the match ball writer/simulator.
   - Publish committed ball/commentary/chat/leaderboard events to **Redis Pub/Sub** (or Redis Streams for short-term replay caching).
   - Run stateless WebSocket gateway pods behind a load balancer, each subscribing to Redis and fanning out to local `rooms` (using pre-serialized buffers).
   - Cache recent `balls` per match in Redis sorted sets (`ZSET` keyed by `seq`) so reconnect bursts of 100k clients hit Redis memory instead of PostgreSQL.
