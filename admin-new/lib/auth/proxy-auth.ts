import { NextResponse } from "next/server";
import { LOGIN } from "../routes.data";

export const SESSION_COOKIE_NAME = "session_token";
export const REFRESH_COOKIE_NAME = "refresh_token";
export const USER_COOKIE_NAME = "user";

export const ADMIN_PREFIX = "/admin";
export const FORBIDDEN_PATH = "/403";
export const ADMIN_ROLES = ["ADMIN", "CONTENT_MANAGER"] as const;
export const AUTH_ENTRY_ROUTES = [LOGIN, "/register"];

export function decodeJwtPayload(
  token: string
): { exp?: number; role?: string; id?: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const jsonStr = atob(base64);
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload || !payload.exp) return true;
  // Expired or expiring within 30 seconds
  return Date.now() >= (payload.exp - 30) * 1000;
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete(REFRESH_COOKIE_NAME);
  response.cookies.delete(USER_COOKIE_NAME);
}
