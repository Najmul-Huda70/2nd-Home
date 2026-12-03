import { Request, Response } from "express";
import * as userService from "../services/user.service.js";
import { ApiError } from "../utils/apiError.js";

export async function getMembers(req: Request, res: Response) {
  const members = await userService.listMembers(req.user!.messId);
  res.json({ success: true, data: members });
}

export async function getPendingRequests(req: Request, res: Response) {
  const pending = await userService.listPendingRequests(req.user!.messId);
  res.json({ success: true, data: pending });
}

export async function decideRequest(req: Request, res: Response) {
  const { id } = req.params;
  if (typeof id !== "string") throw new ApiError(400, "Invalid request id");
  const { decision } = req.body ?? {};

  if (decision !== "APPROVED" && decision !== "REJECTED") {
    throw new ApiError(400, 'decision must be "APPROVED" or "REJECTED"');
  }

  const updated = await userService.decideJoinRequest(req.user!.messId, id, decision);
  res.json({ success: true, data: updated });
}

export async function handoverRole(req: Request, res: Response) {
  const { newManagerId, closeCycle = true } = req.body ?? {};
  if (!newManagerId) throw new ApiError(400, "newManagerId is required");

  const promoted = await userService.handoverManagerRole(
    req.user!.messId,
    req.user!.userId,
    newManagerId,
    Boolean(closeCycle)
  );
  res.json({
    success: true,
    message: closeCycle
      ? `Cycle closed and Manager role transferred to ${promoted.name}`
      : `Manager role transferred to ${promoted.name} (active cycle kept open)`,
    data: promoted,
  });
}

export async function removeMember(req: Request, res: Response) {
  const { id } = req.params;
  if (typeof id !== "string") throw new ApiError(400, "Invalid member id");

  const removed = await userService.removeMember(req.user!.messId, req.user!.userId, id);
  res.json({
    success: true,
    message: `${removed.name} has been removed from the mess.`,
    data: removed,
  });
}
