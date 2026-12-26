import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";
import { env } from "./config/env.js";
import apiRoutes from "./routes/api.js";
import { errorHandler } from "./middleware/errorHandler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, "../../");

const defaultOrigins = ["http://localhost:5000", "http://127.0.0.1:5000"];
const allowedOrigins = Array.from(
  new Set([
    ...defaultOrigins,
    ...(Array.isArray(env.clientOrigin)
      ? env.clientOrigin
      : String(env.clientOrigin || "")
          .split(",")
          .map((origin) => origin.trim())
          .filter(Boolean)),
  ])
);

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "Accept-Language"],
  })
);
app.use(morgan("dev"));
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, max: 200 }));

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api", apiRoutes);
app.use(express.static(publicDir));
app.use(errorHandler);

export default app;