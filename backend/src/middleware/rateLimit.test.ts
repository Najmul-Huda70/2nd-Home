import { describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { createRateLimiter, type RateLimitStore } from "./rateLimit.js";
import { ApiError } from "../utils/apiError.js";

function mockRes() {
  const headers: Record<string, string> = {};
  const res = {
    setHeader: vi.fn((k: string, v: string) => {
      headers[k] = v;
    }),
    headers,
  };
  return res as unknown as Response & { headers: Record<string, string> };
}

describe("rateLimit middleware", () => {
  it("allows requests within limit and blocks overflow with 429", async () => {
    const limiter = createRateLimiter(2, 60_000);
    const req = { ip: "127.0.0.1" } as Request;

    const next1 = vi.fn();
    await limiter(req, mockRes(), next1);
    expect(next1).toHaveBeenCalledWith();

    const next2 = vi.fn();
    await limiter(req, mockRes(), next2);
    expect(next2).toHaveBeenCalledWith();

    const res3 = mockRes();
    const next3 = vi.fn();
    await limiter(req, res3, next3);
    const err = next3.mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).statusCode).toBe(429);
    expect(res3.headers["Retry-After"]).toBeDefined();
  });

  it("supports a custom async RateLimitStore (e.g. Redis)", async () => {
    const customStore: RateLimitStore = {
      increment: vi.fn().mockResolvedValue({ count: 1, resetAt: Date.now() + 30_000 }),
    };

    const limiter = createRateLimiter(10, 30_000, { store: customStore, prefix: "auth" });
    const req = { ip: "10.0.0.5" } as Request;
    const res = mockRes();
    const next = vi.fn();

    await limiter(req, res, next);

    expect(customStore.increment).toHaveBeenCalledWith("auth:10.0.0.5", 30_000);
    expect(res.headers["X-RateLimit-Limit"]).toBe("10");
    expect(res.headers["X-RateLimit-Remaining"]).toBe("9");
    expect(next).toHaveBeenCalledWith();
  });
});
