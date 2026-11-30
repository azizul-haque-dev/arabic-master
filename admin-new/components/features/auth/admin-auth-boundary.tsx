import { AdminShell } from "@/components/layout/admin-shell";
import { ClearSessionBoundary } from "./clear-session-boundary";
import { SessionRefreshBoundary } from "./session-refresh-boundary";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import {
  getAuthSession,
  isAccessTokenExpiredOrNearExpiry,
} from "@/lib/auth/session";

export async function AdminAuthBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  const { accessToken, refreshToken } = await getAuthSession();
  if (
    refreshToken &&
    (!accessToken || isAccessTokenExpiredOrNearExpiry(accessToken, 30))
  ) {
    return <SessionRefreshBoundary />;
  }

  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return <ClearSessionBoundary />;
  }

  return <AdminShell role={currentUser.role}>{children}</AdminShell>;
}
