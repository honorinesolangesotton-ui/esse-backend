import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { firebaseAuth } from "../config/firebase.js";
import { ApiError } from "../utils/api-error.js";
import { slugify, avatarFallback } from "../utils/helpers.js";
import { z } from "zod";

// ─── Schémas de validation ──────────────────────────────────────────────────

const signupSchema = z.object({
  firebaseUid: z.string().min(1),
  email: z.string().email(),
  name: z.string().min(1),
  role: z.enum(["client", "artisan"]).default("client"),
  phone: z.string().optional(),
  city: z.string().optional(),
  avatar_url: z.string().url().optional(),
});

const updateProfileSchema = z.object({
  name: z.string().min(1).optional(),
  phone: z.string().optional(),
  city: z.string().optional(),
  avatar_url: z.string().url().optional(),
});

const promoteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "super_admin"]),
});

const completeOAuthSchema = z.object({
  role: z.enum(["client", "artisan"]).optional(),
});

// ─── Contrôleurs ────────────────────────────────────────────────────────────

/**
 * POST /api/auth/signup
 * Crée le profil DB après inscription Firebase côté client.
 */
export async function signup(req: Request, res: Response, next: NextFunction) {
  try {
    const data = signupSchema.parse(req.body);

    // Vérifier que le Firebase UID existe
    await firebaseAuth.getUser(data.firebaseUid);

    // Créer le profil dans la DB
    const profile = await prisma.profile.create({
      data: {
        id: data.firebaseUid,
        email: data.email,
        name: data.name,
        role: data.role,
        phone: data.phone,
        city: data.city,
        avatar_url: data.avatar_url,
      },
    });

    // Si artisan, créer le profil artisan automatiquement
    if (data.role === "artisan") {
      const slug = slugify(data.name, data.firebaseUid.slice(0, 8));
      const defaultCategory = await prisma.category.findFirst({
        where: { slug: "autre" },
      });

      await prisma.artisanProfile.create({
        data: {
          user_id: data.firebaseUid,
          slug,
          craft: "Artisan",
          category_id: defaultCategory?.id ?? null,
          city: data.city ?? "Cotonou",
          bio: "Profil artisan ESSE — complétez votre présentation.",
        },
      });
    }

    // Créer le wallet
    await prisma.wallet.create({
      data: { user_id: data.firebaseUid },
    });

    res.status(201).json({ success: true, data: { profile } });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/session
 * Retourne le profil de l'utilisateur connecté.
 */
export async function getSession(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.profile) throw ApiError.unauthorized();

    const profile = req.profile;
    res.json({
      success: true,
      data: {
        user: {
          id: profile.id,
          name: profile.name,
          email: profile.email,
          role: profile.role,
          city: profile.city ?? undefined,
          avatar: profile.avatar_url ?? avatarFallback(profile.name),
          phone: profile.phone ?? undefined,
          createdAt: profile.created_at.toISOString().split("T")[0],
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/auth/profile
 * Met à jour le profil de l'utilisateur connecté.
 */
export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = updateProfileSchema.parse(req.body);

    const profile = await prisma.profile.update({
      where: { id: req.uid },
      data,
    });

    res.json({
      success: true,
      data: {
        user: {
          id: profile.id,
          name: profile.name,
          email: profile.email,
          role: profile.role,
          city: profile.city ?? undefined,
          avatar: profile.avatar_url ?? avatarFallback(profile.name),
          phone: profile.phone ?? undefined,
          createdAt: profile.created_at.toISOString().split("T")[0],
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/promote
 * Promeut un utilisateur en admin (admin/super_admin only).
 */
export async function promote(req: Request, res: Response, next: NextFunction) {
  try {
    const data = promoteSchema.parse(req.body);

    const profile = await prisma.profile.findUnique({
      where: { email: data.email },
    });
    if (!profile) throw ApiError.notFound("Utilisateur introuvable.");

    await prisma.profile.update({
      where: { id: profile.id },
      data: { role: data.role },
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/complete-oauth
 * Finalise l'inscription OAuth (attribue le rôle, crée le profil artisan si besoin).
 */
export async function completeOAuth(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid || !req.profile) throw ApiError.unauthorized();
    const data = completeOAuthSchema.parse(req.body);

    const updates: Record<string, unknown> = {};
    if (data.role && data.role !== "client") {
      updates.role = data.role;
    }

    // Récupérer l'avatar Google depuis Firebase
    const firebaseUser = await firebaseAuth.getUser(req.uid);
    if (firebaseUser.photoURL && !req.profile.avatar_url) {
      updates.avatar_url = firebaseUser.photoURL;
    }

    if (Object.keys(updates).length > 0) {
      await prisma.profile.update({
        where: { id: req.uid },
        data: updates,
      });
    }

    // Créer le profil artisan si besoin
    if (data.role === "artisan") {
      const existing = await prisma.artisanProfile.findUnique({
        where: { user_id: req.uid },
      });

      if (!existing) {
        const name = req.profile.name;
        const slug = slugify(name, req.uid.slice(0, 8));
        const defaultCategory = await prisma.category.findFirst({
          where: { slug: "autre" },
        });

        await prisma.artisanProfile.create({
          data: {
            user_id: req.uid,
            slug,
            craft: "Artisan",
            category_id: defaultCategory?.id ?? null,
            city: req.profile.city ?? "Cotonou",
            bio: "Profil artisan ESSE — complétez votre présentation.",
          },
        });
      }
    }

    const profile = await prisma.profile.findUnique({ where: { id: req.uid } });
    res.json({
      success: true,
      data: {
        user: profile
          ? {
              id: profile.id,
              name: profile.name,
              email: profile.email,
              role: profile.role,
              city: profile.city ?? undefined,
              avatar: profile.avatar_url ?? avatarFallback(profile.name),
              phone: profile.phone ?? undefined,
              createdAt: profile.created_at.toISOString().split("T")[0],
            }
          : null,
      },
    });
  } catch (error) {
    next(error);
  }
}
