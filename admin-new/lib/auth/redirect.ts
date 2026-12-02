const ADMIN_ROLES = new Set(["ADMIN", "CONTENT_MANAGER"]);

const RETURN_TO_BASE_URL = "https://arabic-master.invalid";
const NON_RETURN_ROUTES = new Set([
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/oauth/callback",
  "/session-unavailable",
]);

function isAdminOnlyPath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/user" ||
    pathname.startsWith("/user/")
  );
}

export function getSafeReturnTo(returnTo: unknown): string | undefined {
  if (
    typeof returnTo !== "string" ||
    !returnTo.startsWith("/") ||
    returnTo.startsWith("//") ||
    returnTo.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(returnTo)
  ) {
    return undefined;
  }

  try {
    const url = new URL(returnTo, RETURN_TO_BASE_URL);
    const decodedPathname = decodeURIComponent(url.pathname);
    if (
      url.origin !== RETURN_TO_BASE_URL ||
      decodedPathname.startsWith("//") ||
      decodedPathname.includes("\\") ||
      NON_RETURN_ROUTES.has(decodedPathname)
    ) {
      return undefined;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return undefined;
  }
}

export function getPostLoginRedirect(
  role?: string,
  returnTo?: unknown,
): string {
  const safeReturnTo = getSafeReturnTo(returnTo);
  if (safeReturnTo) {
    const pathname = decodeURIComponent(
      new URL(safeReturnTo, RETURN_TO_BASE_URL).pathname,
    );
    if (!isAdminOnlyPath(pathname) || (role && ADMIN_ROLES.has(role))) {
      return safeReturnTo;
    }
  }

  return role && ADMIN_ROLES.has(role) ? "/admin/arabic-entities" : "/profile";
}
