import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import * as ctrl from "../controllers/notifications.controller.js";

const router = Router();

router.get("/", requireAuth, ctrl.getMyNotifications);
router.put("/read-all", requireAuth, ctrl.markAllNotificationsRead);
router.put("/:id/read", requireAuth, ctrl.markNotificationRead);

export default router;
