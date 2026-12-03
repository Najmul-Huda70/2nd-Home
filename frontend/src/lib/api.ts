"use client";

import { ApiEnvelope } from "./types";
import { getToken } from "./auth";

export const DEMO_READONLY_MESSAGE =
  "This is a demo account. You cannot update any information.";
export const DEMO_READONLY_EVENT = "demo-readonly-notice";

export function notifyDemoReadOnly(message = DEMO_READONLY_MESSAGE) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DEMO_READONLY_EVENT, { detail: message }));
  }
}

export class ApiRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Calls same-origin /api/* — Next.js middleware.ts transparently rewrites
 * this to the Express backend, so the backend's real URL never appears
 * in the browser.
 */
export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();

  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });

  const body = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!res.ok || !body?.success) {
    const message = body?.message ?? "Something went wrong";
    if (res.status === 403 && message.toLowerCase().includes("demo account")) {
      notifyDemoReadOnly(message);
    }
    throw new ApiRequestError(res.status, message);
  }

  return body.data;
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, data?: unknown) =>
    apiFetch<T>(path, { method: "POST", body: JSON.stringify(data ?? {}) }),
  put: <T>(path: string, data?: unknown) =>
    apiFetch<T>(path, { method: "PUT", body: JSON.stringify(data ?? {}) }),
  patch: <T>(path: string, data?: unknown) =>
    apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(data ?? {}) }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: "DELETE" }),
};
