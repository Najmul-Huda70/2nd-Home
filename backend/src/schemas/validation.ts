import { z } from "zod";

export const sendOtpSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  otp: z.string().trim().length(6, "6-digit email verification code is required"),
  mode: z.enum(["CREATE_MESS", "JOIN_MESS"]).optional(),
  messName: z.string().trim().optional(),
  inviteCode: z.string().trim().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(1, "password is required"),
});

export const demoLoginSchema = z.object({
  role: z.enum(["MANAGER", "MEMBER"], {
    message: 'role must be "MANAGER" or "MEMBER"',
  }),
});

export const createExpenseSchema = z.object({
  type: z.enum(["BAZAAR", "RENT", "UTILITY", "SALARY", "OTHER"]).default("BAZAAR"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  date: z.string().trim().min(1, "date is required"),
  description: z.string().optional(),
  recordedById: z.string().trim().min(1).optional(),
});

export const batchUpdateExpensesSchema = z.object({
  updates: z.array(
    z.object({
      id: z.string().trim().min(1, "id is required"),
      amount: z.coerce.number().positive("Amount must be greater than 0"),
      description: z.string().optional(),
    })
  ),
});

export const createDepositSchema = z.object({
  userId: z.string().trim().min(1, "userId is required"),
  columnName: z.string().trim().optional(),
  amount: z.coerce.number().positive("Deposit amount must be greater than 0"),
  date: z.string().trim().min(1, "date is required"),
  note: z.string().optional(),
});

export const saveDepositMatrixSchema = z.object({
  renames: z
    .array(
      z.object({
        from: z.string().trim().min(1),
        to: z.string().trim().min(1, "Column name cannot be empty"),
      })
    )
    .default([]),
  updates: z
    .array(
      z.object({
        userId: z.string().trim().min(1),
        columnName: z.string().trim().min(1),
        amount: z.coerce.number().min(0, "Deposit amount cannot be negative"),
      })
    )
    .default([]),
});

export const ensureDepositColumnSchema = z.object({
  columnName: z.string().trim().min(1, "columnName is required"),
});

export const upgradeBillingSchema = z.object({
  method: z.enum(["BKASH", "NAGAD"], {
    message: 'method must be "BKASH" or "NAGAD"',
  }),
  months: z.coerce.number().int().default(3),
});
