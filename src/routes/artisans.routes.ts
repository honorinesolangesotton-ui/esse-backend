import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import * as ctrl from "../controllers/artisans.controller.js";

const router = Router();

// Public
router.get("/", ctrl.searchArtisans);
router.get("/featured", ctrl.getFeaturedArtisans);
router.get("/:slug", ctrl.getArtisanBySlug);
router.get("/:id/reviews", ctrl.getArtisanReviews);

// Authentifié (profil artisan personnel)
router.get("/me", requireAuth, ctrl.getMyArtisanProfile);
router.put("/me", requireAuth, ctrl.updateMyArtisanProfile);
router.post("/me/services", requireAuth, ctrl.addService);
router.delete("/me/services/:id", requireAuth, ctrl.deleteService);
router.post("/me/portfolio", requireAuth, ctrl.addPortfolioItem);
router.delete("/me/portfolio/:id", requireAuth, ctrl.deletePortfolioItem);

export default router;
