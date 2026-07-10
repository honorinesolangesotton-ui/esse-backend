import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";

/**
 * GET /api/categories
 * Liste toutes les catégories actives avec le nombre d'artisans.
 */
export async function getCategories(_req: Request, res: Response, next: NextFunction) {
  try {
    const categories = await prisma.category.findMany({
      where: { active: true },
      orderBy: { sort_order: "asc" },
      include: {
        _count: { select: { artisan_profiles: true } },
      },
    });

    const result = categories.map((c) => ({
      slug: c.slug,
      name: c.name,
      icon: c.icon,
      description: c.description ?? undefined,
      count: c._count.artisan_profiles,
    }));

    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
