import { Request, Response, Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import * as billingService from "../services/billing.service.js";
import { ApiError, asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const data = await billingService.getBillingOverview(req.user!.messId);
    res.json({ success: true, data });
  })
);

router.post(
  "/upgrade",
  requireRole("MANAGER"),
  asyncHandler(async (req: Request, res: Response) => {
    const { method, senderNumber, transactionId, months = 1 } = req.body ?? {};
    if (method !== "BKASH" && method !== "NAGAD") {
      throw new ApiError(400, 'method must be "BKASH" or "NAGAD"');
    }
    if (!senderNumber || !transactionId) {
      throw new ApiError(400, "senderNumber and transactionId are required");
    }

    const request = await billingService.submitUpgradeRequest({
      messId: req.user!.messId,
      requestedById: req.user!.userId,
      method,
      senderNumber: String(senderNumber),
      transactionId: String(transactionId),
      months: Number(months),
    });

    res.status(201).json({
      success: true,
      message: "Payment submitted! It will be verified shortly.",
      data: request,
    });
  })
);

export default router;
