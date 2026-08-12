import { Router } from "express";
import * as depositController from "../controllers/deposit.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

router.get("/", asyncHandler(depositController.getDeposits));
router.get("/all", requireRole("MANAGER"), asyncHandler(depositController.getAllDeposits));
router.post("/", requireRole("MANAGER"), asyncHandler(depositController.createDeposit));

export default router;
