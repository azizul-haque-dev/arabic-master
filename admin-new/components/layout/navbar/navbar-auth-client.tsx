"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/auth/user-context";
import { refreshAuthSession } from "@/lib/auth/client-refresh";
import type { SafeUser } from "@/lib/types/auth";
import type { LearnerOverview } from "@/lib/types/learner";
import { AuthenticatedNavigation } from "./authenticated-navigation";
import { GuestNavigation } from "./guest-navigation";
import { MobileNavigation } from "./mobile-navigation";

interface NavbarAuthClientProps {
  initialUser: SafeUser | null;
  initialOverview: LearnerOverview | null;
  needsSessionRefresh: boolean;
}

export function NavbarAuthClient({
  initialUser,
  initialOverview,
  needsSessionRefresh,
}: NavbarAuthClientProps) {
  const router = useRouter();
  const { user, overview, hasClientOverride, resetClientOverride, setOverview } =
    useUser();
  const [refreshError, setRefreshError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!needsSessionRefresh) return;

    let active = true;
    refreshAuthSession()
      .then((result) => {
        if (!active) return;
        if (result.ok || result.status === 401 || result.status === 403) {
          router.refresh();
        } else {
          setRefreshError(true);
        }
      })
      .catch((error: unknown) => {
        console.error("[Auth] Unable to refresh navbar session:", error);
        if (active) setRefreshError(true);
      });

    return () => {
      active = false;
    };
  }, [needsSessionRefresh, retryCount, router]);

  useEffect(() => {
    if (hasClientOverride) {
      const serverMatchesClient =
        (initialUser?.id ?? null) === (user?.id ?? null);
      if (serverMatchesClient) {
        resetClientOverride();
        setOverview(initialOverview);
      }
    } else {
      setOverview(initialOverview);
    }
  }, [initialUser, initialOverview, hasClientOverride, user?.id, resetClientOverride, setOverview]);

  const activeUser = hasClientOverride ? user : initialUser;
  const activeOverview = hasClientOverride ? overview : initialOverview;

  if (needsSessionRefresh) {
    if (refreshError) {
      return (
        <div className="flex items-center gap-2 lg:justify-self-end">
          <span className="hidden text-xs text-text-secondary sm:inline">
            Session check failed
          </span>
          <button
            type="button"
            onClick={() => {
              setRefreshError(false);
              setRetryCount((count) => count + 1);
            }}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-text hover:bg-neutral-bg"
          >
            Retry
          </button>
        </div>
      );
    }

    return (
      <div
        className="flex items-center gap-2 lg:justify-self-end"
        role="status"
        aria-label="Checking your session"
      >
        <div className="hidden h-10 w-20 animate-pulse rounded-lg bg-neutral-bg sm:block" />
        <div className="hidden h-10 w-28 animate-pulse rounded-lg bg-neutral-bg sm:block" />
        <div className="h-10 w-10 animate-pulse rounded-lg bg-neutral-bg lg:hidden" />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 lg:justify-self-end">
      {activeUser ? (
        <AuthenticatedNavigation user={activeUser} overview={activeOverview} />
      ) : (
        <GuestNavigation />
      )}
      <MobileNavigation user={activeUser} overview={activeOverview} />
    </div>
  );
}
