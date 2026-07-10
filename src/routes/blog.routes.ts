import { Router } from "express";
import * as ctrl from "../controllers/blog.controller.js";

const router = Router();

router.get("/", ctrl.getBlogPosts);
router.get("/:slug", ctrl.getBlogPostBySlug);

export default router;
