import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { avatarFallback } from "../utils/helpers.js";
import type { ArtisanProfile, Profile, Category } from "@prisma/client";

type ArtisanWithRelations = ArtisanProfile & {
  profile: Profile;
  category: Category | null;
};

// Haversine formula to calculate distance between two coordinates in km
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function getRecommendations(req: Request, res: Response, next: NextFunction) {
  try {
    const { lat, lng, limit = "10" } = req.query;
    
    // Fetch all available artisans with their relations
    const artisans = await prisma.artisanProfile.findMany({
      where: { available: true },
      include: { profile: true, category: true },
    });

    let scoredArtisans = artisans.map((artisan) => {
      let score = 0;
      
      // Base score on verification and rating
      if (artisan.verified) score += 50;
      score += (Number(artisan.rating_avg) || 0) * 10;
      score += Math.min(artisan.review_count, 20); // Cap review bonus

      let distance = null;
      // Proximity score
      if (lat && lng && artisan.latitude && artisan.longitude) {
        distance = calculateDistance(
          Number(lat),
          Number(lng),
          artisan.latitude,
          artisan.longitude
        );
        
        // Closer is better (e.g. within 5km gives max points)
        if (distance < 5) score += 40;
        else if (distance < 15) score += 20;
        else if (distance < 50) score += 5;
      }

      return {
        artisan,
        score,
        distance
      };
    });

    // Sort by score descending
    scoredArtisans.sort((a, b) => b.score - a.score);

    // Take top N
    const topArtisans = scoredArtisans.slice(0, Number(limit));

    // Map to public format
    const result = topArtisans.map((item) => {
      const artisan = item.artisan as ArtisanWithRelations;
      const profile = artisan.profile;
      return {
        id: artisan.id,
        slug: artisan.slug,
        name: profile?.name ?? "Artisan",
        craft: artisan.craft,
        categorySlug: artisan.category?.slug ?? "autre",
        city: artisan.city,
        avatar: profile?.avatar_url ?? avatarFallback(profile?.name ?? "A", "fd5a06"),
        cover: artisan.cover_url ?? "https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?w=1200",
        rating: Number(artisan.rating_avg) || 0,
        reviewCount: artisan.review_count,
        startingPrice: artisan.starting_price,
        verified: artisan.verified,
        distance: item.distance ? Math.round(item.distance * 10) / 10 : null // format to 1 decimal
      };
    });

    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
