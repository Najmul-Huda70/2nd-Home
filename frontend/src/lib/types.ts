export type Role = "MANAGER" | "MEMBER";
export type AccountStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ExpenseType = "BAZAAR" | "RENT" | "UTILITY" | "SALARY" | "OTHER";

export interface MessInfo {
  id: string;
  name: string;
  inviteCode: string;
}

export interface CurrentUser {
  id: string;
  messId?: string;
  mess?: MessInfo;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  createdAt?: string;
}

export interface Meal {
  id: string;
  userId: string;
  date: string;
  breakfast: number;
  lunch: number;
  dinner: number;
  user?: { id: string; name: string; email: string };
}

export interface Expense {
  id: string;
  type: ExpenseType;
  amount: number;
  date: string;
  description?: string | null;
  recordedBy?: { id: string; name: string };
}

export interface Deposit {
  id: string;
  userId: string;
  amount: number;
  date: string;
  note?: string | null;
  user?: { id: string; name: string };
}

export interface MemberBalance {
  userId: string;
  name: string;
  meals: number;
  mealCost: number;
  sharedFixedCharge: number;
  totalCost: number;
  deposit: number;
  balance: number;
}

export interface MessSummary {
  month: string;
  totalMeals: number;
  bazaarTotal: number;
  fixedChargesTotal: number;
  totalExpense: number;
  mealRate: number;
  memberCount: number;
  perMember: MemberBalance[];
}

export interface PendingRequest {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}
