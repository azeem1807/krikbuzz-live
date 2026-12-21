import "dotenv/config";
import http from "node:http";
import express from "express";
import cors from "cors";
import { ZodError } from "zod";
import { prisma } from "./config/prisma.js";
import healthRouter from "./routes/health.js";
import authRouter from "./routes/auth.js";
import matchesRouter from "./routes/matches.js";
import predictionsRouter from "./routes/predictions.js";
import chatRouter from "./routes/chat.js";
import askRouter from "./routes/ask.js";
import { registerBallHooks } from "./services/ballHooks.js";
import {
  startDemoSimulator,
  stopDemoSimulator,
} from "./services/demoSimulator.js";
import { closeWebSocketHub, initWebSocketHub } from "./ws/wsHub.js";

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/matches", matchesRouter);
app.use("/api/matches", predictionsRouter);
app.use("/api/matches", chatRouter);
app.use("/api/matches", askRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Centralized error handler (Express 5 automatically forwards async rejections here).
app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Validation failed",
      details: err.issues,
    });
  }

  if (err?.code === "P2002") {
    return res.status(409).json({
      error: "Resource already exists",
    });
  }

  if (err?.code === "P2025") {
    return res.status(404).json({
      error: "Resource not found",
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      error: "Invalid JSON body",
    });
  }

  const statusCode = err?.statusCode || err?.status || 500;
  if (statusCode >= 500) {
    console.error("[server]", err?.isTransientDb ? err.message : err);
  }

  return res.status(statusCode).json({
    error:
      statusCode >= 500 && !err?.isTransientDb
        ? "Internal server error"
        : err.message,
  });
});

const server = http.createServer(app);
initWebSocketHub(server);
const unregisterBallHooks = registerBallHooks();

server.listen(PORT, () => {
  console.log(`Krikbuzz Live backend listening on http://localhost:${PORT}`);
  startDemoSimulator();
});

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  stopDemoSimulator();
  unregisterBallHooks();
  closeWebSocketHub();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("unhandledRejection", (reason) => {
  console.error(
    "[server] Unhandled rejection:",
    reason?.message || reason
  );
});
