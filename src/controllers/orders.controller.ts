import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";
import { generateOrderRef } from "../utils/helpers.js";
import { z } from "zod";

// ─── Schémas ────────────────────────────────────────────────────────────────

const createOrderSchema = z.object({
  artisanId: z.string().uuid(),
  serviceName: z.string().min(1),
  description: z.string().optional(),
  scheduledDate: z.string().datetime().optional(),
});

// ─── Contrôleurs ────────────────────────────────────────────────────────────

/**
 * GET /api/orders?role=client|artisan
 * Mes commandes (client ou artisan).
 */
export async function getMyOrders(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const role = req.query.role as string;

    if (role === "client") {
      const orders = await prisma.order.findMany({
        where: { client_id: req.uid },
        include: {
          timeline: true,
          artisan: { include: { profile: { select: { name: true, avatar_url: true } } } },
        },
        orderBy: { created_at: "desc" },
      });
      return res.json({ success: true, data: orders });
    }

    // Artisan
    const artisan = await prisma.artisanProfile.findUnique({ where: { user_id: req.uid } });
    if (!artisan) return res.json({ success: true, data: [] });

    const orders = await prisma.order.findMany({
      where: { artisan_id: artisan.id },
      include: {
        timeline: true,
        client: { select: { name: true, avatar_url: true, email: true } },
      },
      orderBy: { created_at: "desc" },
    });

    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/orders
 * Créer une commande.
 */
export async function createOrder(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = createOrderSchema.parse(req.body);

    const ref = generateOrderRef();
    const order = await prisma.order.create({
      data: {
        reference: ref,
        client_id: req.uid,
        artisan_id: data.artisanId,
        service_name: data.serviceName,
        description: data.description,
        status: "pending_quote",
        scheduled_date: data.scheduledDate ? new Date(data.scheduledDate) : null,
      },
    });

    // Ajouter l'entrée timeline
    await prisma.orderTimeline.create({
      data: {
        order_id: order.id,
        status: "pending_quote",
        label: "Demande envoyée",
        description: "Votre demande a été transmise à l'artisan.",
      },
    });

    // Notifier l'artisan
    const artisan = await prisma.artisanProfile.findUnique({
      where: { id: data.artisanId },
    });
    if (artisan) {
      await prisma.notification.create({
        data: {
          user_id: artisan.user_id,
          title: "Nouvelle demande",
          description: `Vous avez reçu une nouvelle demande pour "${data.serviceName}".`,
          type: "order",
          link: `/artisan?tab=orders`,
        },
      });
    }

    res.status(201).json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/orders/quotes
 * Mes devis (artisan).
 */
export async function getMyQuotes(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    const artisan = await prisma.artisanProfile.findUnique({ where: { user_id: req.uid } });
    if (!artisan) return res.json({ success: true, data: [] });

    const quotes = await prisma.quote.findMany({
      where: { artisan_id: artisan.id },
      orderBy: { created_at: "desc" },
    });

    res.json({ success: true, data: quotes });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/orders/transactions
 * Mes transactions.
 */
export async function getMyTransactions(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const role = req.query.role as string;

    if (role === "artisan") {
      const artisan = await prisma.artisanProfile.findUnique({ where: { user_id: req.uid } });
      if (!artisan) return res.json({ success: true, data: [] });

      const transactions = await prisma.transaction.findMany({
        where: { artisan_id: artisan.id },
        include: { order: { select: { reference: true, service_name: true } } },
        orderBy: { created_at: "desc" },
      });
      return res.json({ success: true, data: transactions });
    }

    const transactions = await prisma.transaction.findMany({
      where: { client_id: req.uid },
      include: {
        order: { select: { reference: true, service_name: true } },
        artisan: { include: { profile: { select: { name: true } } } },
      },
      orderBy: { created_at: "desc" },
    });

    res.json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/orders/favorites
 * Mes artisans favoris.
 */
export async function getMyFavorites(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    const favorites = await prisma.favorite.findMany({
      where: { client_id: req.uid },
      include: {
        artisan: { include: { profile: true, category: true } },
      },
    });

    res.json({ success: true, data: favorites.map((f) => f.artisan) });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/orders/favorites/:artisanId
 * Toggle favori.
 */
export async function toggleFavorite(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const artisanId = req.params.artisanId as string;

    const existing = await prisma.favorite.findUnique({
      where: { client_id_artisan_id: { client_id: req.uid, artisan_id: artisanId } },
    });

    if (existing) {
      await prisma.favorite.delete({
        where: { client_id_artisan_id: { client_id: req.uid, artisan_id: artisanId } },
      });
      return res.json({ success: true, data: { favorited: false } });
    }

    await prisma.favorite.create({
      data: { client_id: req.uid, artisan_id: artisanId },
    });

    res.json({ success: true, data: { favorited: true } });
  } catch (error) {
    next(error);
  }
}
