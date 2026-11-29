import { Suspense } from "react";
import { ClearSessionBoundary } from "@/components/features/auth/clear-session-boundary";
import { SessionRefreshBoundary } from "@/components/features/auth/session-refresh-boundary";
import { SessionLoadingSkeleton } from "@/components/features/auth/session-loading-skeleton";
import { serverApiFetch } from "@/lib/auth/server-api";
import {
  getAuthSession,
  isAccessTokenExpiredOrNearExpiry,
} from "@/lib/auth/session";

async function ProfileSessionBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  const { accessToken, refreshToken, user } = await getAuthSession();
  if (
    refreshToken &&
    (!accessToken || isAccessTokenExpiredOrNearExpiry(accessToken, 30))
  ) {
    return <SessionRefreshBoundary />;
  }
  if (!accessToken || !user) {
    return <ClearSessionBoundary />;
  }

  let sessionIsValid = false;
  try {
    const response = await serverApiFetch(
      "/auth/me",
      { method: "GET" },
      false,
    );
    sessionIsValid = response.ok;
  } catch (error) {
    console.error("[Auth] Unable to verify the profile session:", error);
  }

  if (!sessionIsValid) return <ClearSessionBoundary />;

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
