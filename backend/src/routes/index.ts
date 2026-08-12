import { Router } from "express";
import authRoutes from "./auth.routes.js";
import depositRoutes from "./deposit.routes.js";
import expenseRoutes from "./expense.routes.js";
import mealRoutes from "./meal.routes.js";
import summaryRoutes from "./summary.routes.js";
import userRoutes from "./user.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/meals", mealRoutes);
router.use("/expenses", expenseRoutes);
router.use("/deposits", depositRoutes);
router.use("/summary", summaryRoutes);

export default router;
