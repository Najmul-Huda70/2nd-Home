import { Request, Response } from "express";
import * as userService from "../services/user.service.js";
import { ApiError } from "../utils/apiError.js";

export async function getMembers(_req: Request, res: Response) {
  const members = await userService.listMembers();
  res.json({ success: true, data: members });
}

export async function getPendingRequests(_req: Request, res: Response) {
  const pending = await userService.listPendingRequests();
  res.json({ success: true, data: pending });
}

export async function decideRequest(req: Request, res: Response) {
  const { id } = req.params;
  if (typeof id !== "string") throw new ApiError(400, "Invalid request id");
  const { decision } = req.body ?? {};

  if (decision !== "APPROVED" && decision !== "REJECTED") {
    throw new ApiError(400, 'decision must be "APPROVED" or "REJECTED"');
  }

  const updated = await userService.decideJoinRequest(id, decision);
  res.json({ success: true, data: updated });
}

export async function handoverRole(req: Request, res: Response) {
  const { newManagerId } = req.body ?? {};
  if (!newManagerId) throw new ApiError(400, "newManagerId is required");

  const promoted = await userService.handoverManagerRole(req.user!.userId, newManagerId);
  res.json({
    success: true,
    message: `Manager role transferred to ${promoted.name}`,
    data: promoted,
  });
}
