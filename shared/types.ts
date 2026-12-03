export type Role = "MANAGER" | "MEMBER";
export type AccountStatus = "PENDING" | "APPROVED" | "REJECTED" | "REMOVED";
export type ExpenseType = "BAZAAR" | "RENT" | "UTILITY" | "SALARY" | "OTHER";
export type CycleStatus = "OPEN" | "CLOSED";
export type MessPlan = "FREE" | "PRO";
export type PaymentMethod = "BKASH" | "NAGAD";
export type PaymentStatus = "PENDING" | "APPROVED" | "REJECTED";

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
  isSuperAdmin?: boolean;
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
  columnName: string;
  amount: number;
  date: string;
  note?: string | null;
  user?: { id: string; name: string };
}

export interface MessCycle {
  id: string;
  messId: string;
  cycleNumber: number;
  managerId: string;
  manager: { id: string; name: string };
  label: string | null;
  startDate: string;
  endDate: string | null;
  status: CycleStatus;
}

export interface DepositMatrixResponse {
  cycle: MessCycle;
  members: Array<{ id: string; name: string; role: Role }>;
  deposits: Deposit[];
  openingBalances: Record<string, number>;
}

export interface MealMatrixResponse {
  cycle: MessCycle;
  members: Array<{ id: string; name: string; role: Role }>;
  meals: Meal[];
}

export interface MemberBalance {
  userId: string;
  name: string;
  openingBalance: number;
  meals: number;
  mealCost: number;
  sharedFixedCharge: number;
  totalCost: number;
  deposit: number;
  balance: number;
}

export interface CycleTrendPoint {
  cycleId: string;
  cycleNumber: number;
  label: string | null;
  status: CycleStatus;
  totalDays: number;
  mealRate: number;
  totalCost: number;
  totalMeals: number;
}

export interface MessSummary {
  cycleId: string;
  cycleNumber: number;
  label: string | null;
  manager: { id: string; name: string };
  startDate: string | Date;
  endDate: string | Date | null;
  isClosed: boolean;
  totalMeals: number;
  bazaarTotal: number;
  fixedChargesTotal: number;
  totalExpense: number;
  totalDeposit: number;
  cashInHand: number;
  mealRate: number;
  memberCount: number;
  perMember: MemberBalance[];
}

export interface PaymentRequestItem {
  id: string;
  messId: string;
  method: PaymentMethod;
  referenceCode: string;
  senderNumber?: string | null;
  transactionId?: string | null;
  amount: number;
  months: number;
  status: PaymentStatus;
  createdAt: string | Date;
  mess?: { id: string; name: string };
}

export interface BillingOverview {
  plan: MessPlan;
  proExpiresAt: string | Date | null;
  paymentRef: string;
  monthlyPriceBdt: number;
  memberLimit: number | null;
  approvedMembers: number;
  paymentRequests: PaymentRequestItem[];
}

export interface AdminOverview {
  stats: {
    totalMesses: number;
    totalUsers: number;
    approvedUsers: number;
    pendingUsers: number;
  };
  messes: Array<{
    id: string;
    name: string;
    inviteCode: string;
    isDemo: boolean;
    plan: MessPlan;
    proExpiresAt: string | null;
    createdAt: string;
    _count: { users: number; meals: number; expenses: number };
  }>;
  payments: PaymentRequestItem[];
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
