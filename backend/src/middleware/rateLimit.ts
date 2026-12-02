import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/apiError.js";

interface RateBucket {
  count: number;
  resetAt: number;
}

/**
 * Lightweight in-memory sliding-window rate limiter to protect auth endpoints
 * from brute-force login or spam signup requests.
 */
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, _res: Response, next: NextFunction) => {
    const key = req.ip || "unknown";
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      // Prune expired buckets occasionally so memory stays bounded.
      if (buckets.size > 5000) {
        for (const [k, v] of buckets) {
          if (v.resetAt <= now) buckets.delete(k);
        }
      }
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      throw new ApiError(429, "Too many requests. Please try again in a few minutes.");
    }

    existing.count += 1;
    next();
  };
}
