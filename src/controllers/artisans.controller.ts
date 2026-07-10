import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";
import { avatarFallback } from "../utils/helpers.js";
import { z } from "zod";
import type { ArtisanProfile, Profile, Category } from "@prisma/client";

// ─── Helpers ────────────────────────────────────────────────────────────────

type ArtisanWithRelations = ArtisanProfile & {
  profile: Profile;
  category: Category | null;
};

function mapArtisanToPublic(
  artisan: ArtisanWithRelations,
  services: { id: string; name: string; description: string | null; price_from: number; unit: string | null }[] = [],
  gallery: { id: string; image_url: string; title: string | null }[] = [],
) {
  const profile = artisan.profile;
  return {
    id: artisan.id,
    userId: artisan.user_id,
    slug: artisan.slug,
    name: profile?.name ?? "Artisan",
    craft: artisan.craft,
    categorySlug: artisan.category?.slug ?? "autre",
    city: artisan.city,
    neighborhood: artisan.neighborhood ?? undefined,
    avatar: profile?.avatar_url ?? avatarFallback(profile?.name ?? "A", "fd5a06"),
    cover: artisan.cover_url ?? "https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?w=1200",
    bio: artisan.bio ?? "",
    rating: Number(artisan.rating_avg) || 0,
    reviewCount: artisan.review_count,
    startingPrice: artisan.starting_price,
    yearsExperience: artisan.years_experience,
    verified: artisan.verified,
    pro: artisan.pro,
    skills: artisan.skills ?? [],
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description ?? undefined,
      priceFrom: s.price_from,
      unit: s.unit ?? undefined,
    })),
    gallery: gallery.map((g) => ({
      id: g.id,
      url: g.image_url,
      title: g.title ?? undefined,
    })),
  };
}

// ─── Schémas ────────────────────────────────────────────────────────────────

const updateArtisanSchema = z.object({
  craft: z.string().optional(),
  bio: z.string().optional(),
  city: z.string().optional(),
  neighborhood: z.string().optional(),
  starting_price: z.number().min(0).optional(),
  years_experience: z.number().min(0).optional(),
  cover_url: z.string().url().optional(),
  skills: z.array(z.string()).optional(),
});

const addServiceSchema = z.object({
  name: z.string().min(1),
  price_from: z.number().min(0),
  unit: z.string().optional(),
});

const addPortfolioSchema = z.object({
  imageUrl: z.string().url(),
  title: z.string().optional(),
});

// ─── Contrôleurs ────────────────────────────────────────────────────────────

/**
 * GET /api/artisans
 * Recherche artisans avec filtres (query params).
 */
export async function searchArtisans(req: Request, res: Response, next: NextFunction) {
  try {
    const { q, category, city, minPrice, maxPrice, minRating, minExperience, verified } = req.query;

    const where: Record<string, unknown> = { available: true };

    if (city) where.city = { contains: city as string, mode: "insensitive" };
    if (verified === "true") where.verified = true;
    if (minPrice) where.starting_price = { ...(where.starting_price as object ?? {}), gte: Number(minPrice) };
    if (maxPrice) where.starting_price = { ...(where.starting_price as object ?? {}), lte: Number(maxPrice) };
    if (minRating) where.rating_avg = { gte: Number(minRating) };
    if (minExperience) where.years_experience = { gte: Number(minExperience) };

    if (category) {
      where.category = { slug: category as string };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let artisans = await prisma.artisanProfile.findMany({
      where: where as any,
      include: { profile: true, category: true },
      orderBy: { rating_avg: "desc" },
    });

    // Filtre textuel sur nom, métier, compétences
    if (q) {
      const search = (q as string).toLowerCase();
      artisans = artisans.filter(
        (a) =>
          a.profile.name.toLowerCase().includes(search) ||
          a.craft.toLowerCase().includes(search) ||
          a.skills.some((s) => s.toLowerCase().includes(search)),
      );
    }

    const result = artisans.map((a) => mapArtisanToPublic(a as ArtisanWithRelations));
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/artisans/featured
 * Artisans en vedette (vérifiés, mieux notés).
 */
export async function getFeaturedArtisans(req: Request, res: Response, next: NextFunction) {
  try {
    const limit = Number(req.query.limit) || 8;

    const artisans = await prisma.artisanProfile.findMany({
      where: { verified: true },
      include: { profile: true, category: true },
      orderBy: { rating_avg: "desc" },
      take: limit,
    });

    const result = artisans.map((a) => mapArtisanToPublic(a as ArtisanWithRelations));
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/artisans/:slug
 * Profil détaillé d'un artisan avec services et portfolio.
 */
export async function getArtisanBySlug(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = req.params.slug as string;

    const artisan = await prisma.artisanProfile.findUnique({
      where: { slug },
      include: { profile: true, category: true },
    });

    if (!artisan) throw ApiError.notFound("Artisan introuvable.");

    const [services, gallery] = await Promise.all([
      prisma.artisanService.findMany({
        where: { artisan_id: artisan.id },
        orderBy: { sort_order: "asc" },
      }),
      prisma.artisanPortfolio.findMany({
        where: { artisan_id: artisan.id },
        orderBy: { sort_order: "asc" },
      }),
    ]);

    const result = mapArtisanToPublic(artisan as ArtisanWithRelations, services, gallery);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/artisans/:id/reviews
 * Avis d'un artisan.
 */
export async function getArtisanReviews(req: Request, res: Response, next: NextFunction) {
  try {
    const reviews = await prisma.review.findMany({
      where: { artisan_id: req.params.id as string },
      orderBy: { created_at: "desc" },
    });

    res.json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/artisans/me
 * Profil artisan de l'utilisateur connecté.
 */
export async function getMyArtisanProfile(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    const artisan = await prisma.artisanProfile.findUnique({
      where: { user_id: req.uid },
      include: { profile: true, category: true },
    });

    if (!artisan) {
      return res.json({ success: true, data: null });
    }

    const [services, gallery] = await Promise.all([
      prisma.artisanService.findMany({ where: { artisan_id: artisan.id } }),
      prisma.artisanPortfolio.findMany({ where: { artisan_id: artisan.id } }),
    ]);

    const result = mapArtisanToPublic(artisan as ArtisanWithRelations, services, gallery);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/artisans/me
 * Mise à jour du profil artisan.
 */
export async function updateMyArtisanProfile(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = updateArtisanSchema.parse(req.body);

    const artisan = await prisma.artisanProfile.update({
      where: { user_id: req.uid },
      data,
      include: { profile: true, category: true },
    });

    const result = mapArtisanToPublic(artisan as ArtisanWithRelations);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/artisans/me/services
 */
export async function addService(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = addServiceSchema.parse(req.body);

    const artisan = await prisma.artisanProfile.findUnique({ where: { user_id: req.uid } });
    if (!artisan) throw ApiError.notFound("Profil artisan introuvable.");

    const count = await prisma.artisanService.count({ where: { artisan_id: artisan.id } });

    const service = await prisma.artisanService.create({
      data: {
        artisan_id: artisan.id,
        name: data.name,
        price_from: data.price_from,
        unit: data.unit ?? "prestation",
        sort_order: count,
      },
    });

    res.status(201).json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/artisans/me/services/:id
 */
export async function deleteService(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    const artisan = await prisma.artisanProfile.findUnique({ where: { user_id: req.uid } });
    if (!artisan) throw ApiError.notFound("Profil artisan introuvable.");

    await prisma.artisanService.deleteMany({
      where: { id: req.params.id as string, artisan_id: artisan.id },
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/artisans/me/portfolio
 */
export async function addPortfolioItem(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = addPortfolioSchema.parse(req.body);

    const artisan = await prisma.artisanProfile.findUnique({ where: { user_id: req.uid } });
    if (!artisan) throw ApiError.notFound("Profil artisan introuvable.");

    const count = await prisma.artisanPortfolio.count({ where: { artisan_id: artisan.id } });

    const item = await prisma.artisanPortfolio.create({
      data: {
        artisan_id: artisan.id,
        image_url: data.imageUrl,
        title: data.title ?? null,
        sort_order: count,
      },
    });

    res.status(201).json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/artisans/me/portfolio/:id
 */
export async function deletePortfolioItem(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    const artisan = await prisma.artisanProfile.findUnique({ where: { user_id: req.uid } });
    if (!artisan) throw ApiError.notFound("Profil artisan introuvable.");

    await prisma.artisanPortfolio.deleteMany({
      where: { id: req.params.id as string, artisan_id: artisan.id },
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
