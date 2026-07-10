import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/roles.js";
import * as ctrl from "../controllers/kyc.controller.js";

const router = Router();

router.post("/submit", requireAuth, ctrl.submitKycDocument);
router.get("/status", requireAuth, ctrl.getKycStatus);
router.get("/documents", requireAuth, requireAdmin, ctrl.getAllKycDocuments);
router.put("/:id/review", requireAuth, requireAdmin, ctrl.reviewKycDocument);

export default router;
