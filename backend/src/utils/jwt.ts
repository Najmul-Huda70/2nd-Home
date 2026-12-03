import type { AccountStatus, Role } from "@2nd-home/shared";
import jwt, { SignOptions } from "jsonwebtoken";

const JWT_SECRET: string = process.env.JWT_SECRET || "";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

if (!JWT_SECRET) {
  // Fail fast — never run with an empty secret.
  console.warn(
    "[jwt] WARNING: JWT_SECRET is not set. Set it in your .env file before deploying."
  );
}

export interface JwtPayload {
  userId: string;
  messId: string;
  role: Role;
  status: AccountStatus;
  isDemo?: boolean;
}

export function signToken(payload: JwtPayload): string {
  const options: SignOptions = { expiresIn: JWT_EXPIRES_IN as SignOptions["expiresIn"] };
  return jwt.sign(payload, JWT_SECRET, options);
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}
