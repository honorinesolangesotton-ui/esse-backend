import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error.js";
import type { UserRole } from "@prisma/client";

/**
 * Middleware de vérification de rôle.
 * Doit être utilisé APRÈS requireAuth.
 * Vérifie que l'utilisateur a un des rôles autorisés.
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.profile) {
      return next(ApiError.unauthorized());
    }

    if (!roles.includes(req.profile.role)) {
      return next(ApiError.forbidden("Vous n'avez pas les droits nécessaires."));
    }

    next();
  };
}

/**
 * Raccourcis courants pour les rôles.
 */
export const requireAdmin = requireRole("admin", "super_admin");
export const requireSuperAdmin = requireRole("super_admin");
export const requireArtisan = requireRole("artisan");
