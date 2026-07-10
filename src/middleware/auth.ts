import type { Request, Response, NextFunction } from "express";
import { firebaseAuth } from "../config/firebase.js";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";
import type { Profile } from "@prisma/client";

/**
 * Extension de l'objet Request Express pour inclure
 * l'utilisateur authentifié et son profil DB.
 */
declare global {
  namespace Express {
    interface Request {
      uid?: string;
      profile?: Profile;
    }
  }
}

/**
 * Middleware d'authentification Firebase.
 * Vérifie le token JWT Bearer dans l'en-tête Authorization,
 * puis récupère le profil utilisateur depuis la base de données.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      throw ApiError.unauthorized("Token d'authentification manquant.");
    }

    const token = authHeader.split("Bearer ")[1];
    const decodedToken = await firebaseAuth.verifyIdToken(token);
    req.uid = decodedToken.uid;

    // Récupérer le profil depuis la DB
    const profile = await prisma.profile.findUnique({
      where: { id: decodedToken.uid },
    });

    if (!profile) {
      throw ApiError.unauthorized("Profil utilisateur introuvable.");
    }

    req.profile = profile;
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      next(error);
    } else {
      next(ApiError.unauthorized("Token invalide ou expiré."));
    }
  }
}

/**
 * Middleware d'authentification optionnel.
 * Si un token est présent, il est vérifié et le profil est attaché.
 * Si aucun token, la requête continue sans authentification.
 */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return next();
    }

    const token = authHeader.split("Bearer ")[1];
    const decodedToken = await firebaseAuth.verifyIdToken(token);
    req.uid = decodedToken.uid;

    const profile = await prisma.profile.findUnique({
      where: { id: decodedToken.uid },
    });

    if (profile) {
      req.profile = profile;
    }
  } catch {
    // Token invalide — on continue sans auth
  }

  next();
}
