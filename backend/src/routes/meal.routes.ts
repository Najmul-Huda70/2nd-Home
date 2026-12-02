import { Router } from "express";
import * as mealController from "../controllers/meal.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

// Read-only for everyone (Members see only their own via controller logic)
router.get("/", asyncHandler(mealController.getMeals));
router.get("/all", requireRole("MANAGER"), asyncHandler(mealController.getAllMeals));

// Write: Member self-service (today/future) + Manager (any date/member)
router.post("/self", asyncHandler(mealController.upsertSelfMeal));
router.post("/", requireRole("MANAGER"), asyncHandler(mealController.upsertMeal));

export default router;
