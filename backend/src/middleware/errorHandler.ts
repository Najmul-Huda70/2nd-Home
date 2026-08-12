import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/apiError.js";

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({ success: false, message: err.message });
  }

  // Prisma unique constraint violation, etc.
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: string }).code;
    if (code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "A record with these details already exists",
      });
    }
    if (code === "P2025") {
      return res.status(404).json({ success: false, message: "Record not found" });
    }
  }

  console.error("[unhandled error]", err);
  return res.status(500).json({ success: false, message: "Internal server error" });
}
