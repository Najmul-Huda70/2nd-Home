import { NextFunction, Request, Response } from "express";
import { ZodType } from "zod";
import { ApiError } from "../utils/apiError.js";

/**
 * Validates `req.body` against a Zod schema and replaces `req.body` with the parsed output.
 * Returns HTTP 400 with the first validation issue message on failure.
 */
export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const path = firstIssue?.path.length ? `${firstIssue.path.join(".")}: ` : "";
      return next(new ApiError(400, `${path}${firstIssue?.message ?? "Invalid request body"}`));
    }
    req.body = result.data;
    return next();
  };
}
