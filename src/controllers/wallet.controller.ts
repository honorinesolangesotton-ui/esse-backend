import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";
import { z } from "zod";

// ─── Schémas ────────────────────────────────────────────────────────────────

const depositSchema = z.object({
  amount: z.number().int().positive("Le montant doit être positif."),
  paymentMethod: z.enum(["momo", "card"]),
  reference: z.string().optional(),
});

const withdrawSchema = z.object({
  amount: z.number().int().positive("Le montant doit être positif."),
  phoneNumber: z.string().min(8, "Numéro de téléphone invalide."),
});

// ─── Contrôleurs ────────────────────────────────────────────────────────────

/**
 * GET /api/wallet
 * Solde et infos du portefeuille.
 */
export async function getWallet(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    let wallet = await prisma.wallet.findUnique({ where: { user_id: req.uid } });

    // Créer le wallet si inexistant
    if (!wallet) {
      wallet = await prisma.wallet.create({ data: { user_id: req.uid } });
    }

    res.json({
      success: true,
      data: {
        id: wallet.id,
        balance: wallet.balance,
        currency: wallet.currency,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/wallet/deposit
 * Déposer de l'argent dans le portefeuille (Mobile Money / carte).
 */
export async function deposit(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = depositSchema.parse(req.body);

    // Récupérer ou créer le wallet
    let wallet = await prisma.wallet.findUnique({ where: { user_id: req.uid } });
    if (!wallet) {
      wallet = await prisma.wallet.create({ data: { user_id: req.uid } });
    }

    // TODO: Intégrer le provider de paiement (MoMo API, Stripe, etc.)
    // Pour l'instant, on simule un dépôt réussi

    const [updatedWallet, transaction] = await prisma.$transaction([
      prisma.wallet.update({
        where: { id: wallet.id },
        data: { balance: { increment: data.amount } },
      }),
      prisma.walletTransaction.create({
        data: {
          wallet_id: wallet.id,
          type: "deposit",
          amount: data.amount,
          description: `Dépôt via ${data.paymentMethod === "momo" ? "Mobile Money" : "Carte bancaire"}`,
          reference: data.reference ?? `DEP-${Date.now().toString(36).toUpperCase()}`,
        },
      }),
    ]);

    // Notification
    await prisma.notification.create({
      data: {
        user_id: req.uid,
        title: "Dépôt effectué",
        description: `${data.amount} FCFA ont été ajoutés à votre portefeuille.`,
        type: "payment",
        link: "/compte?tab=wallet",
      },
    });

    res.status(201).json({
      success: true,
      data: {
        balance: updatedWallet.balance,
        transaction,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/wallet/withdraw
 * Retirer de l'argent du portefeuille vers Mobile Money.
 */
export async function withdraw(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();
    const data = withdrawSchema.parse(req.body);

    const wallet = await prisma.wallet.findUnique({ where: { user_id: req.uid } });
    if (!wallet) throw ApiError.notFound("Portefeuille introuvable.");

    if (wallet.balance < data.amount) {
      throw ApiError.badRequest("Solde insuffisant.");
    }

    // TODO: Intégrer le provider de retrait (MoMo Disbursement API)
    // Pour l'instant, on simule un retrait réussi

    const [updatedWallet, transaction] = await prisma.$transaction([
      prisma.wallet.update({
        where: { id: wallet.id },
        data: { balance: { decrement: data.amount } },
      }),
      prisma.walletTransaction.create({
        data: {
          wallet_id: wallet.id,
          type: "withdrawal",
          amount: -data.amount,
          description: `Retrait vers ${data.phoneNumber}`,
          reference: `WIT-${Date.now().toString(36).toUpperCase()}`,
        },
      }),
    ]);

    // Notification
    await prisma.notification.create({
      data: {
        user_id: req.uid,
        title: "Retrait effectué",
        description: `${data.amount} FCFA ont été envoyés vers ${data.phoneNumber}.`,
        type: "payment",
        link: "/compte?tab=wallet",
      },
    });

    res.json({
      success: true,
      data: {
        balance: updatedWallet.balance,
        transaction,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/wallet/history
 * Historique des transactions du portefeuille.
 */
export async function getWalletHistory(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.uid) throw ApiError.unauthorized();

    const wallet = await prisma.wallet.findUnique({ where: { user_id: req.uid } });
    if (!wallet) return res.json({ success: true, data: [] });

    const limit = Number(req.query.limit) || 50;

    const transactions = await prisma.walletTransaction.findMany({
      where: { wallet_id: wallet.id },
      orderBy: { created_at: "desc" },
      take: limit,
    });

    res.json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
}
