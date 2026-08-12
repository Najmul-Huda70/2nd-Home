import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { signToken } from "../utils/jwt.js";
import { comparePassword, hashPassword } from "../utils/password.js";

export async function registerUser(name: string, email: string, password: string) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ApiError(409, "An account with this email already exists");
  }

  // The very first user ever created becomes the initial Manager so the
  // mess always has someone able to approve subsequent members.
  const userCount = await prisma.user.count();
  const role = userCount === 0 ? "MANAGER" : "MEMBER";
  const status = userCount === 0 ? "APPROVED" : "PENDING";

  const hashed = await hashPassword(password);

  const user = await prisma.user.create({
    data: { name, email, password: hashed, role, status },
  });

  return sanitizeUser(user);
}

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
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

  const token = signToken({ userId: user.id, role: user.role, status: user.status });
  return { token, user: sanitizeUser(user) };
}

/**
 * Demo login — bypasses password checks entirely and uses fixed seeded
 * accounts so the "Demo Manager" / "Demo Member" buttons work instantly.
 */
export async function loginDemoUser(role: "MANAGER" | "MEMBER") {
  const user = await prisma.user.findFirst({ where: { isDemo: true, role } });
  if (!user) {
    throw new ApiError(500, "Demo account not seeded. Run `pnpm prisma:seed`.");
  }
  const token = signToken({ userId: user.id, role: user.role, status: user.status });
  return { token, user: sanitizeUser(user) };
}

function sanitizeUser<T extends { password: string }>(user: T) {
  const { password: _password, ...rest } = user;
  return rest;
}
