import { Router } from "express";
import { getRecommendations } from "../controllers/recommendations.controller.js";

const router = Router();

router.get("/", getRecommendations);

export default router;
