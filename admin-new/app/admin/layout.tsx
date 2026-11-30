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
    <div
      aria-busy="true"
      aria-label="Loading admin workspace"
      className="admin-theme min-h-screen bg-background text-text lg:flex"
    >
      <aside
        aria-hidden="true"
        className="hidden w-64 shrink-0 border-r border-border bg-surface px-3 py-5 lg:sticky lg:top-0 lg:block lg:h-screen"
      >
        <div className="flex items-center gap-3 px-3">
          <div className="h-10 w-10 motion-safe:animate-pulse rounded-lg bg-primary-light" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-32 motion-safe:animate-pulse rounded-default bg-neutral-bg" />
            <div className="h-2.5 w-24 motion-safe:animate-pulse rounded-default bg-neutral-bg" />
          </div>
        </div>
        <div className="mt-10 space-y-2 px-1">
          <div className="mb-3 h-px bg-border" />
          {Array.from({ length: 7 }).map((_, index) => (
            <div
              key={index}
              className="flex h-10 items-center gap-2.5 px-2"
            >
              <div className="h-4 w-4 shrink-0 motion-safe:animate-pulse rounded-default bg-neutral-bg" />
              <div className="h-3.5 flex-1 motion-safe:animate-pulse rounded-default bg-neutral-bg" />
            </div>
          ))}
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <header
          aria-hidden="true"
          className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6"
        >
          <div className="h-9 w-9 motion-safe:animate-pulse rounded-default bg-neutral-bg lg:hidden" />
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 motion-safe:animate-pulse rounded-full bg-neutral-bg" />
            <div className="h-9 w-9 motion-safe:animate-pulse rounded-full bg-secondary-light" />
          </div>
        </header>

        <main className="flex-1 bg-background px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-[1280px] space-y-6">
            <div className="space-y-2">
              <div className="h-7 w-48 motion-safe:animate-pulse rounded-default bg-neutral-bg" />
              <div className="h-4 w-full max-w-md motion-safe:animate-pulse rounded-default bg-neutral-bg" />
            </div>
            <div className="min-h-96 rounded-lg border border-border bg-surface p-4 sm:p-6">
              <div className="h-11 w-full max-w-sm motion-safe:animate-pulse rounded-default bg-neutral-bg" />
              <div className="mt-6 space-y-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-16 motion-safe:animate-pulse rounded-default bg-neutral-bg"
                  />
                ))}
              </div>
            </div>
          </div>
        </main>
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
