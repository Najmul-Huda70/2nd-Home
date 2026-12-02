import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../src/utils/password.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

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
      isDemo: true,
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: managerEmail },
    update: { messId: demoMess.id },
    create: {
      messId: demoMess.id,
      name: "Demo Manager",
      email: managerEmail,
      password: await hashPassword(managerPassword),
      role: "MANAGER",
      status: "APPROVED",
      isDemo: true,
    },
  });

  const member = await prisma.user.upsert({
    where: { email: memberEmail },
    update: { messId: demoMess.id },
    create: {
      messId: demoMess.id,
      name: "Demo Member",
      email: memberEmail,
      password: await hashPassword(memberPassword),
      role: "MEMBER",
      status: "APPROVED",
      isDemo: true,
    },
  });

  const demoCycle = await prisma.messCycle.upsert({
    where: { messId_cycleNumber: { messId: demoMess.id, cycleNumber: 1 } },
    update: {},
    create: {
      id: `cycle-init-${demoMess.id}`,
      messId: demoMess.id,
      cycleNumber: 1,
      managerId: manager.id,
      status: "OPEN",
    },
  });

  // A little sample data so the demo dashboard isn't empty on first login.
  const today = new Date();
  const isoDate = today.toISOString().slice(0, 10);

  await prisma.meal.upsert({
    where: {
      cycleId_userId_date: {
        cycleId: demoCycle.id,
        userId: member.id,
        date: new Date(isoDate),
      },
    },
    update: {},
    create: {
      messId: demoMess.id,
      cycleId: demoCycle.id,
      userId: member.id,
      date: new Date(isoDate),
      breakfast: 1,
      lunch: 1,
      dinner: 1,
      recordedBy: manager.id,
    },
  });

  await prisma.deposit.create({
    data: {
      messId: demoMess.id,
      cycleId: demoCycle.id,
      userId: member.id,
      amount: 2000,
      date: new Date(isoDate),
      note: "Initial demo deposit",
      recordedBy: manager.id,
    },
  });

  await prisma.expense.create({
    data: {
      messId: demoMess.id,
      cycleId: demoCycle.id,
      type: "BAZAAR",
      amount: 450,
      date: new Date(isoDate),
      description: "Daily bazaar — vegetables, fish, rice",
      recordedById: manager.id,
    },
  });

  console.log("✅ Seed complete:");
  console.log(`   Mess:    ${demoMess.name} (${demoMess.inviteCode})`);
  console.log(`   Manager: ${managerEmail} / ${managerPassword}`);
  console.log(`   Member:  ${memberEmail} / ${memberPassword}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
