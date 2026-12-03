import { Router } from "express";
import * as userController from "../controllers/user.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

// Read: any approved member can see the roster
router.get("/", asyncHandler(userController.getMembers));

// Manager-only: approvals & role handover
router.get("/pending", requireRole("MANAGER"), asyncHandler(userController.getPendingRequests));
router.patch("/pending/:id", requireRole("MANAGER"), asyncHandler(userController.decideRequest));
router.post("/handover", requireRole("MANAGER"), asyncHandler(userController.handoverRole));
router.delete("/:id", requireRole("MANAGER"), asyncHandler(userController.removeMember));

export default router;
