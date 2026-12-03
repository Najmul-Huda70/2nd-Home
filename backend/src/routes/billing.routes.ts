import { Request, Response, Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { upgradeBillingSchema } from "../schemas/validation.js";
import * as billingService from "../services/billing.service.js";
import { asyncHandler } from "../utils/apiError.js";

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
  validateBody(upgradeBillingSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { method, months } = req.body;

    const request = await billingService.submitUpgradeRequest({
      messId: req.user!.messId,
      requestedById: req.user!.userId,
      method,
      months,
    });

    res.status(201).json({
      success: true,
      message: "Payment submitted! It will be verified shortly.",
      data: request,
    });
  })
);

export default router;
