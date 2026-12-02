import { Router } from "express";
import * as expenseController from "../controllers/expense.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

router.get("/", asyncHandler(expenseController.getExpenses));
router.post("/", requireRole("MANAGER"), asyncHandler(expenseController.createExpense));
router.put("/batch", requireRole("MANAGER"), asyncHandler(expenseController.batchUpdateExpenses));
router.delete("/:id", requireRole("MANAGER"), asyncHandler(expenseController.removeExpense));

export default router;
