import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";
import { z } from "zod";

// ─── Schémas ────────────────────────────────────────────────────────────────

const sendMessageSchema = z.object({
  conversationId: z.string().uuid(),
  content: z.string().min(1).optional().default("Photo"),
  message_type: z.string().optional().default("text"),
  file_url: z.string().optional(),
});

const createConversationSchema = z.object({
  artisanUserId: z.string().min(1),
});

// ─── Contrôleurs ────────────────────────────────────────────────────────────

/**
 * GET /api/messages/conversations
 * Mes conversations avec dernier message et participants.
 */
export async function getMyConversations(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    // Trouver les conversations où l'utilisateur est participant
    const participations = await prisma.conversationParticipant.findMany({
      where: { user_id: req.uid },
      select: { conversation_id: true },
    });

    const ids = participations.map((p) => p.conversation_id);
    if (!ids.length) return res.json({ success: true, data: [] });

    const conversations = await prisma.conversation.findMany({
      where: { id: { in: ids } },
      include: {
        messages: {
          select: { id: true, content: true, sender_id: true, message_type: true, file_url: true, created_at: true, read_by: true },
          orderBy: { created_at: "desc" },
        },
        participants: {
          include: {
            user: { select: { id: true, name: true, avatar_url: true, role: true } },
          },
        },
      },
      orderBy: { updated_at: "desc" },
    });

    res.json({ success: true, data: conversations });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/messages/send
 * Envoyer un message dans une conversation.
 */
export async function sendMessage(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = sendMessageSchema.parse(req.body);

    // Vérifier que l'utilisateur est participant
    const isParticipant = await prisma.conversationParticipant.findUnique({
      where: {
        conversation_id_user_id: {
          conversation_id: data.conversationId,
          user_id: req.uid,
        },
      },
    });

    if (!isParticipant) throw ApiError.forbidden("Vous n'êtes pas participant de cette conversation.");

    const message = await prisma.message.create({
      data: {
        conversation_id: data.conversationId,
        sender_id: req.uid,
        content: data.content,
        message_type: data.message_type,
        file_url: data.file_url,
        read_by: [req.uid],
      },
    });

    // Mettre à jour la date de la conversation
    await prisma.conversation.update({
      where: { id: data.conversationId },
      data: { updated_at: new Date() },
    });

    // Notifier les autres participants
    const participants = await prisma.conversationParticipant.findMany({
      where: { conversation_id: data.conversationId, user_id: { not: req.uid } },
    });

    if (participants.length > 0) {
      await prisma.notification.createMany({
        data: participants.map((p) => ({
          user_id: p.user_id,
          title: "Nouveau message",
          description: `${req.profile?.name ?? "Quelqu'un"} vous a envoyé un message.`,
          type: "message" as const,
          link: "/messages",
        })),
      });
    }

    res.status(201).json({ success: true, data: message });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/messages/conversation
 * Créer ou trouver une conversation avec un autre utilisateur.
 */
export async function getOrCreateConversation(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = createConversationSchema.parse(req.body);

    if (req.uid === data.artisanUserId) {
      throw ApiError.badRequest("Impossible de se contacter soi-même.");
    }

    // Chercher une conversation existante entre les deux utilisateurs
    const existing = await prisma.$queryRaw<{ conversation_id: string }[]>`
      SELECT cp1.conversation_id
      FROM conversation_participants cp1
      JOIN conversation_participants cp2 ON cp1.conversation_id = cp2.conversation_id
      WHERE cp1.user_id = ${req.uid}
        AND cp2.user_id = ${data.artisanUserId}
      LIMIT 1
    `;

    if (existing.length > 0) {
      return res.json({ success: true, data: { conversationId: existing[0].conversation_id } });
    }

    // Créer nouvelle conversation avec les deux participants
    const conversation = await prisma.conversation.create({
      data: {
        status: "active",
        participants: {
          createMany: {
            data: [{ user_id: req.uid }, { user_id: data.artisanUserId }],
          },
        },
      },
    });

    res.status(201).json({ success: true, data: { conversationId: conversation.id } });
  } catch (error) {
    next(error);
  }
}
