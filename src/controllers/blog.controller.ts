import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";

/**
 * GET /api/blog
 * Articles de blog publiés.
 */
export async function getBlogPosts(_req: Request, res: Response, next: NextFunction) {
  try {
    const posts = await prisma.blogPost.findMany({
      where: { published: true },
      orderBy: { published_at: "desc" },
    });

    res.json({ success: true, data: posts });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/blog/:slug
 * Article de blog par slug.
 */
export async function getBlogPostBySlug(req: Request, res: Response, next: NextFunction) {
  try {
    const post = await prisma.blogPost.findFirst({
      where: { slug: req.params.slug as string, published: true },
    });

    if (!post) {
      return res.json({ success: true, data: null });
    }

    res.json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
}
