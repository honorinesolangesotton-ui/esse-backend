import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";

/**
 * GET /api/notifications?limit=N
 * Mes notifications.
 */
export async function getMyNotifications(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const limit = Number(req.query.limit) || 50;

    const notifications = await prisma.notification.findMany({
      where: { user_id: req.uid },
      orderBy: { created_at: "desc" },
      take: limit,
    });

    res.json({ success: true, data: notifications });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/notifications/:id/read
 * Marquer une notification comme lue.
 */
export async function markNotificationRead(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    await prisma.notification.updateMany({
      where: { id: req.params.id as string, user_id: req.uid },
      data: { read: true },
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/notifications/read-all
 * Marquer toutes les notifications comme lues.
 */
export async function markAllNotificationsRead(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    await prisma.notification.updateMany({
      where: { user_id: req.uid, read: false },
      data: { read: true },
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
