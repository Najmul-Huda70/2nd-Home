import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { hashPassword } from "../src/utils/password.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

function daysAgo(days: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

interface CycleMealSeed {
  userId: string;
  date: Date;
  breakfast: number;
  lunch: number;
  dinner: number;
}

interface CycleExpenseSeed {
  type: "BAZAAR" | "RENT" | "UTILITY" | "SALARY" | "OTHER";
  amount: number;
  date: Date;
  description: string;
}

interface CycleDepositSeed {
  userId: string;
  amount: number;
  date: Date;
  note: string;
}

function computeBalances(
  memberIds: string[],
  opening: Record<string, number>,
  meals: CycleMealSeed[],
  expenses: CycleExpenseSeed[],
  deposits: CycleDepositSeed[]
): Record<string, number> {
  const totalMeals = meals.reduce((s, m) => s + m.breakfast + m.lunch + m.dinner, 0);
  const bazaar = expenses
    .filter((e) => e.type === "BAZAAR")
    .reduce((s, e) => s + e.amount, 0);
  const fixed = expenses
    .filter((e) => e.type !== "BAZAAR")
    .reduce((s, e) => s + e.amount, 0);

  const mealRate = totalMeals > 0 ? bazaar / totalMeals : 0;
  const shared = fixed / (memberIds.length || 1);

  const result: Record<string, number> = {};
  for (const id of memberIds) {
    const mCount = meals
      .filter((m) => m.userId === id)
      .reduce((s, m) => s + m.breakfast + m.lunch + m.dinner, 0);
    const dep = deposits
      .filter((d) => d.userId === id)
      .reduce((s, d) => s + d.amount, 0);
    const cost = mCount * mealRate + shared;
    result[id] = round2((opening[id] ?? 0) + dep - cost);
  }
  return result;
}

async function seedCycleData(params: {
  messId: string;
  cycleNumber: number;
  managerId: string;
  label: string;
  startDaysAgo: number;
  durationDays: number;
  status: "OPEN" | "CLOSED";
  memberIds: string[];
  openingBalances: Record<string, number>;
  fixedExpenses: Array<{ type: "RENT" | "UTILITY" | "SALARY" | "OTHER"; amount: number; description: string }>;
  depositPerMember: number[];
  bazaarBase: number;
}) {
  const {
    messId,
    cycleNumber,
    managerId,
    label,
    startDaysAgo,
    durationDays,
    status,
    memberIds,
    openingBalances,
    fixedExpenses,
    depositPerMember,
    bazaarBase,
  } = params;

  const startDate = daysAgo(startDaysAgo);
  const endDate = status === "CLOSED" ? daysAgo(startDaysAgo - durationDays + 1) : null;

  const meals: CycleMealSeed[] = [];
  const expenses: CycleExpenseSeed[] = [];
  const deposits: CycleDepositSeed[] = [];

  for (let dayOffset = 0; dayOffset < durationDays; dayOffset++) {
    const date = daysAgo(startDaysAgo - dayOffset);

    for (let idx = 0; idx < memberIds.length; idx++) {
      // Deterministic realistic variation (some half/guest meals or skipped breakfasts)
      const pattern = (dayOffset + idx) % 7;
      const breakfast = pattern === 0 ? 0 : 1;
      const lunch = pattern === 3 ? 2 : 1;
      const dinner = pattern === 5 ? 0 : 1;

      meals.push({
        userId: memberIds[idx],
        date,
        breakfast,
        lunch,
        dinner,
      });
    }

    // Daily/periodic bazaar expenses
    if (dayOffset % 2 === 0) {
      expenses.push({
        type: "BAZAAR",
        amount: bazaarBase + ((dayOffset * 75) % 450),
        date,
        description: `Bazaar day #${dayOffset + 1} — rice, fish, vegetables, spices`,
      });
    }
  }

  for (const fe of fixedExpenses) {
    expenses.push({
      type: fe.type,
      amount: fe.amount,
      date: startDate,
      description: fe.description,
    });
  }

  for (let idx = 0; idx < memberIds.length; idx++) {
    deposits.push({
      userId: memberIds[idx],
      amount: depositPerMember[idx],
      date: startDate,
      note: `Cycle #${cycleNumber} deposit`,
    });
  }

  const balancesJson =
    status === "CLOSED"
      ? computeBalances(memberIds, openingBalances, meals, expenses, deposits)
      : undefined;

  const cycle = await prisma.messCycle.create({
    data: {
      messId,
      cycleNumber,
      managerId,
      label,
      startDate,
      endDate,
      status,
      balancesJson,
    },
  });

  await prisma.meal.createMany({
    data: meals.map((m) => ({
      messId,
      cycleId: cycle.id,
      userId: m.userId,
      date: m.date,
      breakfast: m.breakfast,
      lunch: m.lunch,
      dinner: m.dinner,
      recordedBy: managerId,
    })),
  });

  await prisma.expense.createMany({
    data: expenses.map((e) => ({
      messId,
      cycleId: cycle.id,
      type: e.type,
      amount: e.amount,
      date: e.date,
      description: e.description,
      recordedById: managerId,
    })),
  });

  await prisma.deposit.createMany({
    data: deposits.map((d) => ({
      messId,
      cycleId: cycle.id,
      userId: d.userId,
      amount: d.amount,
      date: d.date,
      note: d.note,
      recordedBy: managerId,
    })),
  });

  return { cycle, balancesJson: balancesJson ?? {} };
}

async function main() {
  const managerEmail = process.env.DEMO_MANAGER_EMAIL || "manager@2ndhome.demo";
  const managerPassword = process.env.DEMO_MANAGER_PASSWORD || "Demo@Manager123";
  const memberEmail = process.env.DEMO_MEMBER_EMAIL || "member@2ndhome.demo";
  const memberPassword = process.env.DEMO_MEMBER_PASSWORD || "Demo@Member123";

  const demoMess = await prisma.mess.upsert({
    where: { inviteCode: "DEMO-2NDHOME" },
    update: {},
    create: {
      id: "default-demo-mess",
      name: "2nd Home Demo Mess",
      inviteCode: "DEMO-2NDHOME",
      paymentRef: "2HA7B3",
      isDemo: true,
    },
  });

  const hashedManagerPass = await hashPassword(managerPassword);
  const hashedMemberPass = await hashPassword(memberPassword);

  const manager = await prisma.user.upsert({
    where: { email: managerEmail },
    update: { messId: demoMess.id, role: "MANAGER", status: "APPROVED", isDemo: true },
    create: {
      messId: demoMess.id,
      name: "Demo Manager",
      email: managerEmail,
      password: hashedManagerPass,
      role: "MANAGER",
      status: "APPROVED",
      isDemo: true,
    },
  });

  const member1 = await prisma.user.upsert({
    where: { email: memberEmail },
    update: { messId: demoMess.id, role: "MEMBER", status: "APPROVED", isDemo: true },
    create: {
      messId: demoMess.id,
      name: "Demo Member",
      email: memberEmail,
      password: hashedMemberPass,
      role: "MEMBER",
      status: "APPROVED",
      isDemo: true,
    },
  });

  const extraMembers = [
    { name: "Rafi Ahmed", email: "rafi@2ndhome.demo" },
    { name: "Tanvir Hasan", email: "tanvir@2ndhome.demo" },
    { name: "Sabbir Hossain", email: "sabbir@2ndhome.demo" },
    { name: "Mehedi Islam", email: "mehedi@2ndhome.demo" },
  ];

  const createdExtras = [];
  for (const m of extraMembers) {
    const u = await prisma.user.upsert({
      where: { email: m.email },
      update: { messId: demoMess.id, role: "MEMBER", status: "APPROVED" },
      create: {
        messId: demoMess.id,
        name: m.name,
        email: m.email,
        password: hashedMemberPass,
        role: "MEMBER",
        status: "APPROVED",
      },
    });
    createdExtras.push(u);
  }

  // One pending join request so Managers can test the approval UI immediately
  await prisma.user.upsert({
    where: { email: "nabil@2ndhome.demo" },
    update: { messId: demoMess.id, role: "MEMBER", status: "PENDING" },
    create: {
      messId: demoMess.id,
      name: "Nabil Chowdhury",
      email: "nabil@2ndhome.demo",
      password: hashedMemberPass,
      role: "MEMBER",
      status: "PENDING",
    },
  });

  const allApproved = [manager, member1, ...createdExtras];
  const memberIds = allApproved.map((u) => u.id);

  // Reset only the demo mess cycles so re-running seed stays clean and idempotent
  await prisma.messCycle.deleteMany({ where: { messId: demoMess.id } });

  // Cycle #1: 30-day closed cycle managed by Rafi Ahmed (52 days ago -> 23 days ago)
  const c1 = await seedCycleData({
    messId: demoMess.id,
    cycleNumber: 1,
    managerId: createdExtras[0].id, // Rafi Ahmed
    label: "30-Day Full Cycle",
    startDaysAgo: 52,
    durationDays: 30,
    status: "CLOSED",
    memberIds,
    openingBalances: {},
    fixedExpenses: [
      { type: "RENT", amount: 18000, description: "House rent" },
      { type: "UTILITY", amount: 3600, description: "Electricity, gas, water & Wi-Fi" },
      { type: "SALARY", amount: 6000, description: "Chef monthly salary" },
    ],
    depositPerMember: [9500, 8500, 9200, 8800, 9000, 8400],
    bazaarBase: 1450,
  });

  // Cycle #2: 18-day closed cycle managed by Tanvir Hasan (22 days ago -> 5 days ago)
  const c2 = await seedCycleData({
    messId: demoMess.id,
    cycleNumber: 2,
    managerId: createdExtras[1].id, // Tanvir Hasan
    label: "18-Day Mid-Month Cycle",
    startDaysAgo: 22,
    durationDays: 18,
    status: "CLOSED",
    memberIds,
    openingBalances: c1.balancesJson,
    fixedExpenses: [
      { type: "UTILITY", amount: 2400, description: "Mid-cycle utility & gas" },
      { type: "SALARY", amount: 3600, description: "Chef 18-day settlement" },
    ],
    depositPerMember: [4200, 4000, 4500, 3800, 4100, 4300],
    bazaarBase: 1300,
  });

  // Cycle #3: Current OPEN cycle managed by Demo Manager (started 4 days ago -> today)
  await seedCycleData({
    messId: demoMess.id,
    cycleNumber: 3,
    managerId: manager.id,
    label: "Current Active Cycle",
    startDaysAgo: 4,
    durationDays: 5,
    status: "OPEN",
    memberIds,
    openingBalances: c2.balancesJson,
    fixedExpenses: [{ type: "OTHER", amount: 900, description: "Kitchen gas cylinder refill" }],
    depositPerMember: [2500, 2000, 2200, 2000, 2500, 1800],
    bazaarBase: 1200,
  });

  console.log("✅ Demo Mess Seed complete:");
  console.log(`   Mess:    ${demoMess.name} (${demoMess.inviteCode})`);
  console.log(`   Manager: ${managerEmail} / ${managerPassword}`);
  console.log(`   Member:  ${memberEmail} / ${memberPassword} (+4 more members, 1 pending)`);
  console.log("   Cycles:  Cycle #1 (30d Closed), Cycle #2 (18d Closed), Cycle #3 (5d Open)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
