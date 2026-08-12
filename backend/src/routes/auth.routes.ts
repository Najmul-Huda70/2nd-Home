import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.post("/register", asyncHandler(authController.register));
router.post("/login", asyncHandler(authController.login));
router.post("/demo-login", asyncHandler(authController.demoLogin));
router.get("/me", authenticate, asyncHandler(authController.me));

export default router;
