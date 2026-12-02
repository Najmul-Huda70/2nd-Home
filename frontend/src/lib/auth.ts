"use client";

export const TOKEN_COOKIE = "2nd_home_token";

/**
 * The token is stored in a plain (non-httpOnly) cookie so the edge
 * middleware can read it for route guarding. The Express backend is the
 * real security boundary — it re-verifies the JWT signature and the
 * account's APPROVED status on every request.
 */
export function setToken(token: string) {
  const maxAge = 60 * 60 * 24 * 7; // 7 days, mirrors JWT_EXPIRES_IN default
  document.cookie = `${TOKEN_COOKIE}=${token}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

export function getToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${TOKEN_COOKIE}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function clearToken() {
  document.cookie = `${TOKEN_COOKIE}=; path=/; max-age=0`;
}

export interface DecodedToken {
  userId: string;
  messId?: string;
  role: "MANAGER" | "MEMBER";
  status: "PENDING" | "APPROVED" | "REJECTED";
  exp?: number;
}

/** Decodes the JWT payload for quick client-side UX checks (not verified). */
export function decodeToken(token: string): DecodedToken | null {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json) as DecodedToken;
  } catch {
    return null;
  }
}
