import { NextRequest, NextResponse } from "next/server";
import { LOGIN, PUBLIC_ROUTES, ROOT } from "./lib/routes.data";
import { getPostLoginRedirect } from "./lib/auth/redirect";
import {
  SESSION_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  USER_COOKIE_NAME,
  ADMIN_PREFIX,
  FORBIDDEN_PATH,
  ADMIN_ROLES,
  AUTH_ENTRY_ROUTES,
  decodeJwtPayload,
  isTokenExpired,
  clearSessionCookies,
} from "./lib/auth/proxy-auth";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;
  const userCookie = request.cookies.get(USER_COOKIE_NAME)?.value;
  const hasValidToken = !!token && !isTokenExpired(token);

  // Auth/session API routes own their refresh behavior.
  if (
    pathname.startsWith("/api/auth") ||
    pathname === "/api/me"
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    if (!hasValidToken && !refreshToken) {
      const response = NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
      clearSessionCookies(response);
      return response;
    }

    // Route handlers can refresh expired sessions without blocking in proxy.
    return NextResponse.next();
  }

  const isPublicRoute =
    PUBLIC_ROUTES.some((route) => pathname.startsWith(route)) ||
    pathname === ROOT;
  const isAuthEntryRoute = AUTH_ENTRY_ROUTES.includes(pathname);

  // The page boundary can show its loading state while restoring the session.
  if (!hasValidToken && !isPublicRoute && refreshToken) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(
      "x-app-path",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (!hasValidToken && !isPublicRoute) {
    const loginUrl = new URL(LOGIN, request.nextUrl);
    loginUrl.searchParams.set(
      "returnTo",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    const redirectRes = NextResponse.redirect(loginUrl, request);
    clearSessionCookies(redirectRes);
    return redirectRes;
  }

  if (hasValidToken && isAuthEntryRoute) {
    let role: string | undefined;
    if (userCookie) {
      try {
        role = JSON.parse(userCookie).role;
      } catch (error) {
        console.error("Error parsing user cookie:", error);
      }
    }
    const redirectPath = getPostLoginRedirect(
      role,
      request.nextUrl.searchParams.get("returnTo"),
    );
    return NextResponse.redirect(new URL(redirectPath, request.nextUrl), request);
  }

  let userRole: string | undefined;
  let userId: string | undefined;

  if (userCookie) {
    try {
      const decodedUser = JSON.parse(userCookie);
      userRole = decodedUser.role;
      userId = decodedUser.id ? String(decodedUser.id) : undefined;
    } catch (error) {
      console.error("Error parsing user cookie:", error);
    }
  }

  if (hasValidToken && (!userRole || !userId)) {
    const jwtPayload = decodeJwtPayload(token!);
    if (jwtPayload) {
      userRole = userRole || jwtPayload.role;
      userId = userId || (jwtPayload.id ? String(jwtPayload.id) : undefined);
    }
  }

  if (userRole) {
    const isAdminRoute = pathname.startsWith(ADMIN_PREFIX);
    const isUserRoute = pathname.startsWith("/user");

    if (isAdminRoute && !ADMIN_ROLES.includes(userRole as (typeof ADMIN_ROLES)[number])) {
      return NextResponse.redirect(new URL(FORBIDDEN_PATH, request.nextUrl), request);
    }

    if (isUserRoute && !ADMIN_ROLES.includes(userRole as (typeof ADMIN_ROLES)[number])) {
      return NextResponse.redirect(new URL(FORBIDDEN_PATH, request.nextUrl), request);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(
    "x-app-path",
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
  );
  if (userId) requestHeaders.set("x-user-id", userId);
  if (userRole) requestHeaders.set("x-user-role", userRole);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/user/:path",
    "/api/:path*",
    "/403/:path*",
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
  ],
};
