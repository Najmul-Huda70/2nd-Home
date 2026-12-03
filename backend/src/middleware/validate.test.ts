import { describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { validateBody } from "./validate.js";
import { errorHandler } from "./errorHandler.js";
import { createExpenseSchema, upgradeBillingSchema } from "../schemas/validation.js";
import { ApiError } from "../utils/apiError.js";

function mockRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status: vi.fn().mockImplementation((code: number) => {
      res.statusCode = code;
      return res;
    }),
    json: vi.fn().mockImplementation((payload: unknown) => {
      res.body = payload;
      return res;
    }),
  };
  return res as unknown as Response & { statusCode: number; body: unknown };
}

describe("validateBody middleware & Zod schemas", () => {
  it("parses valid expense body and calls next()", () => {
    const middleware = validateBody(createExpenseSchema);
    const req = {
      body: { amount: "250", date: "2026-12-03", description: "Fish" },
    } as Request;
    const next = vi.fn();

    middleware(req, {} as Response, next);

    expect(req.body).toEqual({
      type: "BAZAAR",
      amount: 250,
      date: "2026-12-03",
      description: "Fish",
    });
    expect(next).toHaveBeenCalledWith();
  });

  it("forwards ApiError(400) when validation fails", () => {
    const middleware = validateBody(upgradeBillingSchema);
    const req = { body: { method: "ROCKET", months: 3 } } as Request;
    const next = vi.fn();

    middleware(req, {} as Response, next);

    const err = next.mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).statusCode).toBe(400);
    expect((err as ApiError).message).toContain('method must be "BKASH" or "NAGAD"');
  });

  it("errorHandler returns 503 on transient database timeout errors", () => {
    const res = mockRes();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    errorHandler({ code: "P2039" }, {} as Request, res, vi.fn());

    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({
      success: false,
      message: "Database connection timed out. Please try again in a moment.",
    });

    consoleSpy.mockRestore();
  });
});
