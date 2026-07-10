import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error.js";
import { logger } from "../index.js";

/**
 * Middleware de gestion centralisée des erreurs.
 * Capte les ApiError et les erreurs inattendues,
 * retourne une réponse JSON formatée.
 */
export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  // Erreur Prisma — contrainte unique violée
  if (err.constructor?.name === "PrismaClientKnownRequestError") {
    const prismaError = err as Error & { code: string; meta?: { target?: string[] } };
    if (prismaError.code === "P2002") {
      res.status(409).json({
        success: false,
        error: `Entrée en double : ${prismaError.meta?.target?.join(", ") ?? "champ unique"}`,
      });
      return;
    }
    if (prismaError.code === "P2025") {
      res.status(404).json({
        success: false,
        error: "Ressource introuvable.",
      });
      return;
    }
  }

  // Erreur inattendue
  logger.error({ err, path: req.path, method: req.method }, "Erreur non gérée");

  res.status(500).json({
    success: false,
    error: "Erreur interne du serveur.",
  });
}
