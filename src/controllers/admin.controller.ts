import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";
import { z } from "zod";

// ─── Schémas ────────────────────────────────────────────────────────────────

const verifyArtisanSchema = z.object({ verified: z.boolean() });

const updateSettingsSchema = z.object({
  email_notifications: z.boolean().optional(),
  maintenance_mode: z.boolean().optional(),
  allow_registrations: z.boolean().optional(),
  payments_enabled: z.boolean().optional(),
  reviews_enabled: z.boolean().optional(),
});

// ─── Contrôleurs ────────────────────────────────────────────────────────────

/**
 * GET /api/admin/stats
 * Statistiques globales de la plateforme.
 */
export async function getAdminStats(_req: Request, res: Response, next: NextFunction) {
  try {
    const [users, artisans, orders, disputes, txs] = await Promise.all([
      prisma.profile.count(),
      prisma.artisanProfile.count(),
      prisma.order.count(),
      prisma.dispute.count({ where: { status: "under_review" } }),
      prisma.transaction.findMany({
        where: { escrow_status: "released" },
        select: { commission: true },
      }),
    ]);

    const revenue = txs.reduce((sum, t) => sum + t.commission, 0);

    res.json({
      success: true,
      data: { users, artisans, orders, revenue, disputes },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/artisans
 * Tous les artisans (admin).
 */
export async function getAllArtisans(_req: Request, res: Response, next: NextFunction) {
  try {
    const artisans = await prisma.artisanProfile.findMany({
      include: { profile: true, category: true },
      orderBy: { created_at: "desc" },
    });

    res.json({ success: true, data: artisans });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/clients
 * Tous les clients (admin).
 */
export async function getAllClients(_req: Request, res: Response, next: NextFunction) {
  try {
    const clients = await prisma.profile.findMany({
      where: { role: "client" },
      orderBy: { created_at: "desc" },
    });

    res.json({ success: true, data: clients });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/artisans/:id/verify
 * Vérifier/dévérifier un artisan.
 */
export async function verifyArtisan(req: Request, res: Response, next: NextFunction) {
  try {
    const data = verifyArtisanSchema.parse(req.body);

    await prisma.artisanProfile.update({
      where: { id: req.params.id as string },
      data: { verified: data.verified },
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/logs
 * Logs d'activité (100 derniers).
 */
export async function getActivityLogs(_req: Request, res: Response, next: NextFunction) {
  try {
    const logs = await prisma.activityLog.findMany({
      orderBy: { created_at: "desc" },
      take: 100,
    });

    res.json({ success: true, data: logs });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/settings
 * Paramètres de la plateforme.
 */
export async function getPlatformSettings(_req: Request, res: Response, next: NextFunction) {
  try {
    const settings = await prisma.platformSetting.findMany();

    const defaults: Record<string, boolean> = {
      email_notifications: true,
      maintenance_mode: false,
      allow_registrations: true,
      payments_enabled: true,
      reviews_enabled: true,
    };

    const result: Record<string, boolean> = { ...defaults };
    for (const row of settings) {
      result[row.key] = Boolean(row.value);
    }

    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/settings
 * Mettre à jour les paramètres.
 */
export async function updatePlatformSettings(req: Request, res: Response, next: NextFunction) {
  try {
    const data = updateSettingsSchema.parse(req.body);

    const entries = Object.entries(data).filter(([, v]) => v !== undefined);

    for (const [key, value] of entries) {
      await prisma.platformSetting.upsert({
        where: { key },
        update: { value: value as unknown as boolean },
        create: { key, value: value as unknown as boolean },
      });
    }

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/categories/stats
 * Statistiques par catégorie.
 */
export async function getCategoryStats(_req: Request, res: Response, next: NextFunction) {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { sort_order: "asc" },
      include: {
        _count: { select: { artisan_profiles: true } },
      },
    });

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    // Compter les missions par catégorie (30 derniers jours)
    const orders = await prisma.order.findMany({
      where: { created_at: { gte: thirtyDaysAgo } },
      select: { artisan: { select: { category_id: true } } },
    });

    const missionCount: Record<string, number> = {};
    for (const o of orders) {
      const catId = o.artisan.category_id;
      if (catId) missionCount[catId] = (missionCount[catId] ?? 0) + 1;
    }

    const result = categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      active: c.active,
      artisans: c._count.artisan_profiles,
      missions: missionCount[c.id] ?? 0,
    }));

    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/orders
 * Toutes les commandes.
 */
export async function getAllOrders(_req: Request, res: Response, next: NextFunction) {
  try {
    const orders = await prisma.order.findMany({
      include: {
        client: { select: { name: true } },
        artisan: { include: { profile: { select: { name: true } } } },
      },
      orderBy: { created_at: "desc" },
    });

    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/transactions
 * Toutes les transactions.
 */
export async function getAllTransactions(_req: Request, res: Response, next: NextFunction) {
  try {
    const transactions = await prisma.transaction.findMany({
      orderBy: { created_at: "desc" },
    });

    res.json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/disputes
 * Tous les litiges.
 */
export async function getAllDisputes(_req: Request, res: Response, next: NextFunction) {
  try {
    const disputes = await prisma.dispute.findMany({
      include: {
        client: { select: { name: true } },
        artisan: { include: { profile: { select: { name: true } } } },
      },
      orderBy: { created_at: "desc" },
    });

    res.json({ success: true, data: disputes });
  } catch (error) {
    next(error);
  }
}
