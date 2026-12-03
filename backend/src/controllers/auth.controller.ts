import { Request, Response } from "express";
import * as authService from "../services/auth.service.js";
import * as emailService from "../services/email.service.js";
import * as userService from "../services/user.service.js";
import { ApiError } from "../utils/apiError.js";

export async function sendOtp(req: Request, res: Response) {
  const { email } = req.body ?? {};
  const result = await emailService.requestEmailOtp(email);
  res.json({
    success: true,
    message: "Verification code sent to your email.",
    data: { expiresInMinutes: result.expiresInMinutes },
  });
}

export async function register(req: Request, res: Response) {
  const { name, email, password, otp, mode, messName, inviteCode } = req.body ?? {};

  if (!name || !email || !password || !otp) {
    throw new ApiError(400, "name, email, password, and otp are required");
  }
  if (String(password).length < 6) {
    throw new ApiError(400, "Password must be at least 6 characters");
  }

  const resolvedMode =
    mode === "CREATE_MESS" || mode === "JOIN_MESS"
      ? mode
      : inviteCode
        ? "JOIN_MESS"
        : "CREATE_MESS";

  const result = await authService.registerUser({
    name,
    email,
    password,
    otp,
    mode: resolvedMode,
    messName,
    inviteCode,
  });

  const message =
    resolvedMode === "CREATE_MESS"
      ? "Mess created! You are signed in as Manager."
      : "Registration successful. Await Manager approval before logging in.";

  res.status(201).json({
    success: true,
    message,
    data: result,
  });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    throw new ApiError(400, "email and password are required");
  }

  const result = await authService.loginUser(email, password);
  res.status(200).json({ success: true, data: result });
}

/** POST /api/auth/demo-login  body: { role: "MANAGER" | "MEMBER" } */
export async function demoLogin(req: Request, res: Response) {
  const { role } = req.body ?? {};
  if (role !== "MANAGER" && role !== "MEMBER") {
    throw new ApiError(400, 'role must be "MANAGER" or "MEMBER"');
  }

  const result = await authService.loginDemoUser(role);
  res.status(200).json({ success: true, data: result });
}

/** GET /api/auth/me — returns the profile of the currently authenticated user */
export async function me(req: Request, res: Response) {
  const user = await userService.getUserById(req.user!.userId);
  if (!user) throw new ApiError(404, "User not found");
  res.json({ success: true, data: user });
}
