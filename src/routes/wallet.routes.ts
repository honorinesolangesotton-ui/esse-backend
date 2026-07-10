import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import * as ctrl from "../controllers/wallet.controller.js";

const router = Router();

router.get("/", requireAuth, ctrl.getWallet);
router.post("/deposit", requireAuth, ctrl.deposit);
router.post("/withdraw", requireAuth, ctrl.withdraw);
router.get("/history", requireAuth, ctrl.getWalletHistory);

export default router;
