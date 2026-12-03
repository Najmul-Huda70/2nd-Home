import crypto from "node:crypto";
import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { signToken } from "../utils/jwt.js";
import { comparePassword, hashPassword } from "../utils/password.js";
import { generateUniquePaymentRef } from "./billing.service.js";
import { verifyEmailOtp } from "./email.service.js";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  otp: string;
  mode: "CREATE_MESS" | "JOIN_MESS";
  messName?: string;
  inviteCode?: string;
}

const MESS_SELECT = { id: true, name: true, inviteCode: true } as const;

async function generateUniqueInviteCode(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = `MESS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const exists = await prisma.mess.findUnique({ where: { inviteCode: code } });
    if (!exists) return code;
  }
  return `MESS-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function registerUser(input: RegisterInput) {
  const { name, email, password, otp, mode, messName, inviteCode } = input;
  const normalizedEmail = email.trim().toLowerCase();
  const hashed = await hashPassword(password);

  if (mode === "CREATE_MESS") {
    const cleanMessName = messName?.trim();
    if (!cleanMessName) {
      throw new ApiError(400, "Mess name is required to create a new mess");
    }

    const [code, paymentRef] = await Promise.all([
      generateUniqueInviteCode(),
      generateUniquePaymentRef(),
    ]);

    const { user, mess } = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email: normalizedEmail } });
      if (existing) {
        throw new ApiError(409, "An account with this email already exists");
      }

      await verifyEmailOtp(normalizedEmail, otp, tx);

      const createdMess = await tx.mess.create({
        data: { name: cleanMessName, inviteCode: code, paymentRef },
        select: MESS_SELECT,
      });

      const createdUser = await tx.user.create({
        data: {
          name,
          email: normalizedEmail,
          password: hashed,
          role: "MANAGER",
          status: "APPROVED",
          messId: createdMess.id,
        },
      });

      await tx.messCycle.create({
        data: {
          messId: createdMess.id,
          cycleNumber: 1,
          managerId: createdUser.id,
          status: "OPEN",
        },
      });

      return { user: createdUser, mess: createdMess };
    });

    const token = signToken({
      userId: user.id,
      messId: user.messId,
      role: user.role,
      status: user.status,
    });

    return {
      mode,
      token,
      user: { ...sanitizeUser(user), mess },
    };
  }

  const cleanCode = inviteCode?.trim().toUpperCase();
  if (!cleanCode) {
    throw new ApiError(400, "Invite code is required to join an existing mess");
  }

  const { user, mess } = await prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { email: normalizedEmail } });
    const canReactivate =
      existing && (existing.status === "REMOVED" || existing.status === "REJECTED");
    if (existing && !canReactivate) {
      throw new ApiError(409, "An account with this email already exists");
    }

    const foundMess = await tx.mess.findUnique({
      where: { inviteCode: cleanCode },
      select: MESS_SELECT,
    });
    if (!foundMess) {
      throw new ApiError(404, "No mess found with that invite code");
    }

    await verifyEmailOtp(normalizedEmail, otp, tx);

    const savedUser = canReactivate
      ? await tx.user.update({
          where: { id: existing.id },
          data: {
            name,
            password: hashed,
            role: "MEMBER",
            status: "PENDING",
            messId: foundMess.id,
          },
        })
      : await tx.user.create({
          data: {
            name,
            email: normalizedEmail,
            password: hashed,
            role: "MEMBER",
            status: "PENDING",
            messId: foundMess.id,
          },
        });

    return { user: savedUser, mess: foundMess };
  });

  return {
    mode,
    token: null,
    user: { ...sanitizeUser(user), mess },
  };
}

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { mess: { select: MESS_SELECT } },
  });
  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const valid = await comparePassword(password, user.password);
  if (!valid) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (user.status === "PENDING") {
    throw new ApiError(403, "Your account is still awaiting Manager approval");
  }
  if (user.status === "REJECTED") {
    throw new ApiError(403, "Your join request was rejected. Contact the Manager.");
  }
  if (user.status === "REMOVED") {
    throw new ApiError(403, "Your account has been removed from this mess. Contact the Manager.");
  }

  const token = signToken({
    userId: user.id,
    messId: user.messId,
    role: user.role,
    status: user.status,
    isDemo: user.isDemo,
  });
  return { token, user: sanitizeUser(user) };
}

/**
 * Demo login — bypasses password checks entirely and uses fixed seeded
 * accounts so the "Demo Manager" / "Demo Member" buttons work instantly.
 */
export async function loginDemoUser(role: "MANAGER" | "MEMBER") {
  const user = await prisma.user.findFirst({
    where: { isDemo: true, role },
    include: { mess: { select: MESS_SELECT } },
  });
  if (!user) {
    throw new ApiError(500, "Demo account not seeded. Run `npm run prisma:seed`.");
  }
  if (user.status !== "APPROVED") {
    throw new ApiError(403, "This demo account has been removed or is not approved.");
  }
  const token = signToken({
    userId: user.id,
    messId: user.messId,
    role: user.role,
    status: user.status,
    isDemo: user.isDemo,
  });
  return { token, user: sanitizeUser(user) };
}

function sanitizeUser<T extends { password: string }>(user: T) {
  const { password: _password, ...rest } = user;
  return rest;
}
