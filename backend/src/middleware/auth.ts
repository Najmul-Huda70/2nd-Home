import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/apiError.js";
import { JwtPayload, verifyToken } from "../utils/jwt.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

/**
 * Verifies the Bearer token, attaches the decoded payload to req.user,
 * and blocks anyone whose account isn't APPROVED yet (mirrors the
 * PENDING/REJECTED gate enforced at the edge in middleware.ts).
 */
export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new ApiError(401, "Missing or malformed Authorization header");
  }

  const token = header.slice(7);

  let payload: JwtPayload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (payload.status !== "APPROVED") {
    throw new ApiError(403, "Account is not approved yet");
  }

  req.user = payload;
  next();
}

/** Restricts a route to one or more roles, e.g. requireRole("MANAGER") */
export function requireRole(...roles: Array<"MANAGER" | "MEMBER">) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new ApiError(403, "You do not have permission to perform this action");
    }
    next();
  };
}
