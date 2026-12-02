import { Router } from "express";
import * as depositController from "../controllers/deposit.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

router.get("/", asyncHandler(depositController.getDeposits));
router.get("/matrix", asyncHandler(depositController.getDepositMatrix));
router.get("/all", requireRole("MANAGER"), asyncHandler(depositController.getAllDeposits));

router.post("/", requireRole("MANAGER"), asyncHandler(depositController.createDeposit));
router.post("/column", requireRole("MANAGER"), asyncHandler(depositController.ensureDepositColumn));
router.put("/matrix", requireRole("MANAGER"), asyncHandler(depositController.saveDepositMatrix));
router.delete(
  "/column/:columnName",
  requireRole("MANAGER"),
  asyncHandler(depositController.deleteDepositColumn)
);

export default router;
