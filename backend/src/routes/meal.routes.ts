import { Router } from "express";
import * as mealController from "../controllers/meal.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

// Read-only for everyone
router.get("/", asyncHandler(mealController.getMeals));
router.get("/matrix", asyncHandler(mealController.getMealMatrix));
router.get("/all", requireRole("MANAGER"), asyncHandler(mealController.getAllMeals));

// Write: Manager only
router.post("/", requireRole("MANAGER"), asyncHandler(mealController.upsertMeal));
router.post("/date", requireRole("MANAGER"), asyncHandler(mealController.ensureDateRow));
router.put("/date", requireRole("MANAGER"), asyncHandler(mealController.saveDateRow));
router.delete("/date/:date", requireRole("MANAGER"), asyncHandler(mealController.deleteDateRow));

export default router;
