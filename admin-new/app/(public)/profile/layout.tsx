import { Suspense } from "react";
import {
  SessionLoadingSkeleton,
  SessionRefreshBoundary,
} from "@/components/features/auth/session-refresh-boundary";
import {
  getAuthSession,
  isAccessTokenExpiredOrNearExpiry,
} from "@/lib/auth/session";

async function ProfileSessionBoundary({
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

  return children;
}

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<SessionLoadingSkeleton />}>
      <ProfileSessionBoundary>{children}</ProfileSessionBoundary>
    </Suspense>
  );
}
