import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/roles.js";
import * as ctrl from "../controllers/auth.controller.js";

const router = Router();

router.post("/signup", ctrl.signup);
router.get("/session", requireAuth, ctrl.getSession);
router.put("/profile", requireAuth, ctrl.updateProfile);
router.post("/promote", requireAuth, requireAdmin, ctrl.promote);
router.post("/complete-oauth", requireAuth, ctrl.completeOAuth);

export default router;
