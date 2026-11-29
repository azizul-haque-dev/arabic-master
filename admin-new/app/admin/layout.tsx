import { Suspense } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { ClearSessionBoundary } from "@/components/features/auth/clear-session-boundary";
import { SessionRefreshBoundary } from "@/components/features/auth/session-refresh-boundary";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import {
  getAuthSession,
  isAccessTokenExpiredOrNearExpiry,
} from "@/lib/auth/session";

async function AdminAuthBoundary({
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

function AdminLoadingFallback() {
  return (
    <div className="admin-theme min-h-screen bg-background p-8">
      <div className="mx-auto max-w-[1280px] space-y-4">
        <div className="h-12 w-64 animate-pulse rounded-xl bg-neutral-bg" />
        <div className="h-96 w-full animate-pulse rounded-2xl bg-white" />
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AdminLoadingFallback />}>
      <AdminAuthBoundary>{children}</AdminAuthBoundary>
    </Suspense>
  );
}
