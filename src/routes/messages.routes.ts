import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import * as ctrl from "../controllers/messages.controller.js";

const router = Router();

router.get("/conversations", requireAuth, ctrl.getMyConversations);
router.post("/send", requireAuth, ctrl.sendMessage);
router.post("/conversation", requireAuth, ctrl.getOrCreateConversation);

export default router;
