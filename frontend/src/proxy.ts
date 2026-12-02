import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:5000";
const TOKEN_COOKIE = "2nd_home_token";

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // --- 1. API Proxy -------------------------------------------------
  // Every /api/* call from the browser hits this Next.js origin, not the
  // Express server directly. We rewrite it server-side so the backend's
  // real host is never exposed in client network requests, and so CORS
  // never has to be configured for a public backend origin.
  if (pathname.startsWith("/api")) {
    const target = new URL(pathname + search, API_URL);
    return NextResponse.rewrite(target);
  }

  // --- 2. Route guard for /dashboard/* -------------------------------
  if (pathname.startsWith("/dashboard")) {
    const token = req.cookies.get(TOKEN_COOKIE)?.value;

    if (!token) {
      return redirectToLogin(req, "Please log in to continue.");
    }

    const payload = decodeJwtPayload(token);

    // Cheap UX-layer check only — expired/tampered tokens are still
    // rejected for real by the Express `authenticate` middleware on
    // every API call. This just avoids flashing a dashboard shell at
    // someone who isn't approved yet.
    if (!payload || payload.status !== "APPROVED") {
      return redirectToLogin(
        req,
        payload?.status === "PENDING"
          ? "Your account is still awaiting Manager approval."
          : "Your session has expired. Please log in again."
      );
    }

    // Manager-only sections
    if (
      (pathname.startsWith("/dashboard/members") ||
        pathname.startsWith("/dashboard/billing")) &&
      payload.role !== "MANAGER"
    ) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
  }

  return NextResponse.next();
}

function redirectToLogin(req: NextRequest, message: string) {
  const url = new URL("/login", req.url);
  url.searchParams.set("notice", message);
  const res = NextResponse.redirect(url);
  res.cookies.delete(TOKEN_COOKIE);
  return res;
}

interface JwtPayload {
  userId: string;
  role: "MANAGER" | "MEMBER";
  status: "PENDING" | "APPROVED" | "REJECTED";
  exp?: number;
}

function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const segment = token.split(".")[1];
    const json = atob(segment.replace(/-/g, "+").replace(/_/g, "/"));
    const payload = JSON.parse(json) as JwtPayload;
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};
