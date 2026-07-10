import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";
import { z } from "zod";

// ─── Schémas ────────────────────────────────────────────────────────────────

const submitKycSchema = z.object({
  documentType: z.enum(["id_card", "passport", "business_license"]),
  documentUrl: z.string().url(),
});

const reviewKycSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  reviewNote: z.string().optional(),
});

// ─── Contrôleurs ────────────────────────────────────────────────────────────

/**
 * POST /api/kyc/submit
 * Soumettre un document KYC.
 */
export async function submitKycDocument(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = submitKycSchema.parse(req.body);

    const document = await prisma.kycDocument.create({
      data: {
        user_id: req.uid,
        document_type: data.documentType,
        document_url: data.documentUrl,
        status: "pending",
      },
    });

    // Notifier les admins
    const admins = await prisma.profile.findMany({
      where: { role: { in: ["admin", "super_admin"] } },
      select: { id: true },
    });

    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          user_id: admin.id,
          title: "Nouveau document KYC",
          description: `${req.profile?.name ?? "Un utilisateur"} a soumis un document de vérification.`,
          type: "validation" as const,
          link: "/adminessep?tab=kyc",
        })),
      });
    }

    res.status(201).json({ success: true, data: document });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/kyc/status
 * Statut de vérification KYC de l'utilisateur connecté.
 */
export async function getKycStatus(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    const documents = await prisma.kycDocument.findMany({
      where: { user_id: req.uid },
      orderBy: { submitted_at: "desc" },
    });

    const isVerified = documents.some((d) => d.status === "approved");

    res.json({
      success: true,
      data: {
        verified: isVerified,
        documents,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/kyc/documents
 * Tous les documents KYC (admin only).
 */
export async function getAllKycDocuments(_req: Request, res: Response, next: NextFunction) {
  try {
    const documents = await prisma.kycDocument.findMany({
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: { submitted_at: "desc" },
    });

    res.json({ success: true, data: documents });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/kyc/:id/review
 * Approuver ou rejeter un document KYC (admin only).
 */
export async function reviewKycDocument(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = reviewKycSchema.parse(req.body);

    const document = await prisma.kycDocument.update({
      where: { id: req.params.id as string },
      data: {
        status: data.status,
        reviewer_id: req.uid,
        review_note: data.reviewNote,
        reviewed_at: new Date(),
      },
    });

    // Si approuvé, marquer l'artisan comme vérifié
    if (data.status === "approved") {
      await prisma.artisanProfile.updateMany({
        where: { user_id: document.user_id },
        data: { verified: true },
      });
    }

    // Notifier l'utilisateur
    await prisma.notification.create({
      data: {
        user_id: document.user_id,
        title: data.status === "approved" ? "KYC approuvé ✅" : "KYC rejeté ❌",
        description:
          data.status === "approved"
            ? "Votre document de vérification a été approuvé. Votre profil est maintenant vérifié !"
            : `Votre document a été rejeté. ${data.reviewNote ?? "Veuillez soumettre un nouveau document."}`,
        type: "validation",
        link: "/compte?tab=kyc",
      },
    });

    res.json({ success: true, data: document });
  } catch (error) {
    next(error);
  }
}
