import { Suspense } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { AdminWorkspaceSkeleton } from "@/components/layout/admin-skeletons";
import { ClearSessionBoundary } from "./clear-session-boundary";
import { SessionRefreshBoundary } from "./session-refresh-boundary";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import {
  getAuthSession,
  isAccessTokenExpiredOrNearExpiry,
} from "@/lib/auth/session";

export function AdminAuthBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <AdminWorkspaceSkeleton>
          <div aria-label="Checking admin session" className="space-y-5">
            <div className="h-12 w-64 max-w-full animate-pulse rounded-2xl bg-skeleton" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-32 animate-pulse rounded-2xl bg-skeleton" />
              <div className="h-32 animate-pulse rounded-2xl bg-skeleton" />
            </div>
          </div>
        </AdminWorkspaceSkeleton>
      }
    >
      <AdminAuthContent>{children}</AdminAuthContent>
    </Suspense>
  );
}

async function AdminAuthContent({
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

  return (
    <AdminShell role={currentUser.role} userId={currentUser.userId}>
      {children}
    </AdminShell>
  );
}
