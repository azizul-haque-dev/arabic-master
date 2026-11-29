import { Suspense } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import {
  SessionRefreshBoundary,
} from "@/components/features/auth/session-refresh-boundary";
import { SessionLoadingSkeleton } from "@/components/features/auth/session-loading-skeleton";
import {
  getAuthSession,
  isAccessTokenExpiredOrNearExpiry,
} from "@/lib/auth/session";

async function AuthSessionBoundary({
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

  return <AuthShell>{children}</AuthShell>;
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<SessionLoadingSkeleton />}>
      <AuthSessionBoundary>{children}</AuthSessionBoundary>
    </Suspense>
  );
}
