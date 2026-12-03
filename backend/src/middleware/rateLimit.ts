import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/apiError.js";

export interface RateLimitResult {
  count: number;
  resetAt: number;
}

/**
 * Pluggable rate-limit store interface.
 * Defaults to in-memory for single-instance deployments; pass a Redis-backed
 * implementation when scaling across multiple backend instances.
 */
export interface RateLimitStore {
  increment(key: string, windowMs: number): Promise<RateLimitResult> | RateLimitResult;
}

export class MemoryRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, RateLimitResult>();

  increment(key: string, windowMs: number): RateLimitResult {
    const now = Date.now();
    const existing = this.buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      const fresh = { count: 1, resetAt: now + windowMs };
      this.buckets.set(key, fresh);

      if (this.buckets.size > 5000) {
        for (const [k, v] of this.buckets) {
          if (v.resetAt <= now) this.buckets.delete(k);
        }
      }
      return fresh;
    }

    existing.count += 1;
    return existing;
  }
}

export interface RateLimiterOptions {
  store?: RateLimitStore;
  prefix?: string;
}

/**
 * Sliding-window rate limiter with a pluggable store backend.
 */
export function createRateLimiter(
  maxRequests: number,
  windowMs: number,
  options: RateLimiterOptions = {}
) {
  const store = options.store ?? new MemoryRateLimitStore();
  const prefix = options.prefix ?? "rl";

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = `${prefix}:${req.ip || "unknown"}`;
      const { count, resetAt } = await store.increment(key, windowMs);
      const remaining = Math.max(0, maxRequests - count);

      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(remaining));

      if (count > maxRequests) {
        const retryAfterSec = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
        res.setHeader("Retry-After", String(retryAfterSec));
        return next(new ApiError(429, "Too many requests. Please try again in a few minutes."));
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}
