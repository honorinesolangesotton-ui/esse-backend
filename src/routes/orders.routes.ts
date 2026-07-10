import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import * as ctrl from "../controllers/orders.controller.js";

const router = Router();

router.get("/", requireAuth, ctrl.getMyOrders);
router.post("/", requireAuth, ctrl.createOrder);
router.get("/quotes", requireAuth, ctrl.getMyQuotes);
router.get("/transactions", requireAuth, ctrl.getMyTransactions);
router.get("/favorites", requireAuth, ctrl.getMyFavorites);
router.post("/favorites/:artisanId", requireAuth, ctrl.toggleFavorite);

export default router;
