import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { demoLoginSchema, loginSchema, registerSchema, sendOtpSchema } from "../schemas/validation.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.post("/send-otp", validateBody(sendOtpSchema), asyncHandler(authController.sendOtp));
router.post("/register", validateBody(registerSchema), asyncHandler(authController.register));
router.post("/login", validateBody(loginSchema), asyncHandler(authController.login));
router.post("/demo-login", validateBody(demoLoginSchema), asyncHandler(authController.demoLogin));
router.get("/me", authenticate, asyncHandler(authController.me));

export default router;
