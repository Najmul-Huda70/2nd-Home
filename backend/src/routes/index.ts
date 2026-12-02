import { Router } from "express";
import { createRateLimiter } from "../middleware/rateLimit.js";
import adminRoutes from "./admin.routes.js";
import authRoutes from "./auth.routes.js";
import billingRoutes from "./billing.routes.js";
import depositRoutes from "./deposit.routes.js";
import expenseRoutes from "./expense.routes.js";
import mealRoutes from "./meal.routes.js";
import summaryRoutes from "./summary.routes.js";
import userRoutes from "./user.routes.js";

const router = Router();
const authLimiter = createRateLimiter(30, 15 * 60 * 1000);

router.use("/admin", adminRoutes);
router.use("/auth", authLimiter, authRoutes);
router.use("/billing", billingRoutes);
router.use("/users", userRoutes);
router.use("/meals", mealRoutes);
router.use("/expenses", expenseRoutes);
router.use("/deposits", depositRoutes);
router.use("/summary", summaryRoutes);

export default router;
