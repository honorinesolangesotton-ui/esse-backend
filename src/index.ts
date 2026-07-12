import express from "express";
import cors from "cors";
import pino from "pino";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";

// Routes
import authRoutes from "./routes/auth.routes.js";
import categoriesRoutes from "./routes/categories.routes.js";
import artisansRoutes from "./routes/artisans.routes.js";
import ordersRoutes from "./routes/orders.routes.js";
import messagesRoutes from "./routes/messages.routes.js";
import notificationsRoutes from "./routes/notifications.routes.js";
import blogRoutes from "./routes/blog.routes.js";
import walletRoutes from "./routes/wallet.routes.js";
import kycRoutes from "./routes/kyc.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import recommendationsRoutes from "./routes/recommendations.routes.js";

// ─── Logger ─────────────────────────────────────────────────────────────────

export const logger = pino({
  transport:
    env.NODE_ENV === "development"
      ? { target: "pino-pretty", options: { colorize: true } }
      : undefined,
  level: env.NODE_ENV === "development" ? "debug" : "info",
});

// ─── Express App ────────────────────────────────────────────────────────────

const app = express();

// Middleware globaux
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Logging des requêtes
app.use((req, _res, next) => {
  logger.info({ method: req.method, url: req.url }, "→ Request");
  next();
});

// ─── Routes API ─────────────────────────────────────────────────────────────

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/artisans", artisansRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/messages", messagesRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/blog", blogRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/kyc", kycRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/recommendations", recommendationsRoutes);

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// ─── Error handling ─────────────────────────────────────────────────────────

app.use(errorHandler);

// 404 pour les routes non trouvées
app.use((_req, res) => {
  res.status(404).json({ success: false, error: "Route introuvable." });
});

// ─── Démarrage ──────────────────────────────────────────────────────────────

app.listen(env.PORT, () => {
  logger.info(`🚀 ESSE Backend démarré sur http://localhost:${env.PORT}`);
  logger.info(`📊 Health check : http://localhost:${env.PORT}/api/health`);
  logger.info(`🌍 CORS : ${env.CORS_ORIGIN}`);
  logger.info(`⚙️  Environnement : ${env.NODE_ENV}`);
});

export default app;
