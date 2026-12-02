import { Request, Response, Router } from "express";
import prisma from "../lib/prisma.js";
import { authenticate, requireSuperAdmin } from "../middleware/auth.js";
import { ApiError, asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate, asyncHandler(requireSuperAdmin));

router.get(
  "/overview",
  asyncHandler(async (_req: Request, res: Response) => {
    const [totalMesses, totalUsers, approvedUsers, pendingUsers, messes, payments] =
      await Promise.all([
        prisma.mess.count(),
        prisma.user.count(),
        prisma.user.count({ where: { status: "APPROVED" } }),
        prisma.user.count({ where: { status: "PENDING" } }),
        prisma.mess.findMany({
          select: {
            id: true,
            name: true,
            inviteCode: true,
            isDemo: true,
            plan: true,
            proExpiresAt: true,
            createdAt: true,
            _count: { select: { users: true, meals: true, expenses: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.paymentRequest.findMany({
          include: { mess: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      ]);

    res.json({
      success: true,
      data: {
        stats: { totalMesses, totalUsers, approvedUsers, pendingUsers },
        messes,
        payments,
      },
    });
  })
);

router.patch(
  "/payments/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    if (typeof id !== "string") throw new ApiError(400, "Invalid payment id");
    const { decision } = req.body ?? {};
    if (decision !== "APPROVED" && decision !== "REJECTED") {
      throw new ApiError(400, 'decision must be "APPROVED" or "REJECTED"');
    }

    const payment = await prisma.paymentRequest.findUnique({
      where: { id },
      include: { mess: { select: { id: true, plan: true, proExpiresAt: true } } },
    });
    if (!payment) throw new ApiError(404, "Payment request not found");
    if (payment.status !== "PENDING") {
      throw new ApiError(400, "Payment request has already been reviewed");
    }

    if (decision === "REJECTED") {
      const updated = await prisma.paymentRequest.update({
        where: { id },
        data: { status: "REJECTED", reviewedAt: new Date() },
      });
      res.json({ success: true, data: updated });
      return;
    }

    const baseDate =
      payment.mess.proExpiresAt && payment.mess.proExpiresAt.getTime() > Date.now()
        ? payment.mess.proExpiresAt
        : new Date();
    const nextExpiry = new Date(
      baseDate.getTime() + payment.months * 30 * 24 * 60 * 60 * 1000
    );

    const [updatedPayment] = await prisma.$transaction([
      prisma.paymentRequest.update({
        where: { id },
        data: { status: "APPROVED", reviewedAt: new Date() },
      }),
      prisma.mess.update({
        where: { id: payment.messId },
        data: { plan: "PRO", proExpiresAt: nextExpiry },
      }),
    ]);

    res.json({ success: true, data: updatedPayment });
  })
);

export default router;
