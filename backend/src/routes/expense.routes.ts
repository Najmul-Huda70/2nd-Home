import { Router } from "express";
import * as expenseController from "../controllers/expense.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { batchUpdateExpensesSchema, createExpenseSchema } from "../schemas/validation.js";
import { asyncHandler } from "../utils/apiError.js";

const router = Router();

router.use(authenticate);

router.get("/", asyncHandler(expenseController.getExpenses));
router.post(
  "/",
  requireRole("MANAGER"),
  validateBody(createExpenseSchema),
  asyncHandler(expenseController.createExpense)
);
router.put(
  "/batch",
  requireRole("MANAGER"),
  validateBody(batchUpdateExpensesSchema),
  asyncHandler(expenseController.batchUpdateExpenses)
);
router.delete("/:id", requireRole("MANAGER"), asyncHandler(expenseController.removeExpense));

export default router;
