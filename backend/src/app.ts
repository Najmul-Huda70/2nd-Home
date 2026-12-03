import cors from "cors";
import express, { Application } from "express";
import { checkDatabaseHealth } from "./lib/prisma.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import apiRoutes from "./routes/index.js";

const app: Application = express();
app.set("trust proxy", 1);

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim());

app.use(
  cors({
    // The Next.js middleware.ts proxy is the primary caller in production,
    // but CORS stays configured for direct browser calls in local dev.
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/health", async (_req, res) => {
  const dbOk = await checkDatabaseHealth();
  res.status(dbOk ? 200 : 503).json({
    success: dbOk,
    service: "2nd-home-backend",
    status: dbOk ? "ok" : "degraded",
    db: dbOk ? "connected" : "disconnected",
  });
});

app.use("/api", apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
