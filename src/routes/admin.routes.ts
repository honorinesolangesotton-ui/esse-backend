import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/roles.js";
import * as ctrl from "../controllers/admin.controller.js";

const router = Router();

// Tous les endpoints admin nécessitent auth + rôle admin
router.use(requireAuth, requireAdmin);

router.get("/stats", ctrl.getAdminStats);
router.get("/artisans", ctrl.getAllArtisans);
router.get("/clients", ctrl.getAllClients);
router.post("/artisans/:id/verify", ctrl.verifyArtisan);
router.get("/logs", ctrl.getActivityLogs);
router.get("/settings", ctrl.getPlatformSettings);
router.put("/settings", ctrl.updatePlatformSettings);
router.get("/categories/stats", ctrl.getCategoryStats);
router.get("/orders", ctrl.getAllOrders);
router.get("/transactions", ctrl.getAllTransactions);
router.get("/disputes", ctrl.getAllDisputes);

export default router;
