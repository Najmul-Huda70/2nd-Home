import { Router } from "express";
import * as summaryController from "../controllers/summary.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

router.get("/cycles", asyncHandler(summaryController.getCycles));
router.get("/trend", asyncHandler(summaryController.getCycleTrend));
router.get("/", asyncHandler(summaryController.getMessSummary));
router.get("/my-balance", asyncHandler(summaryController.getMyBalance));
router.post("/close", requireRole("MANAGER"), asyncHandler(summaryController.closeCycle));

export default router;
