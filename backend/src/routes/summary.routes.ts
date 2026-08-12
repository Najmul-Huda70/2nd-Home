import { Router } from "express";
import * as summaryController from "../controllers/summary.controller.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

router.get("/", asyncHandler(summaryController.getMessSummary));
router.get("/my-balance", asyncHandler(summaryController.getMyBalance));

export default router;
