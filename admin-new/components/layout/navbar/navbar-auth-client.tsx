"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/auth/user-context";
import {
  getRefreshFailureUrl,
  refreshAuthSession,
} from "@/lib/auth/client-refresh";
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

  useEffect(() => {
    if (!needsSessionRefresh) return;

    let active = true;
    refreshAuthSession()
      .then((result) => {
        if (!active) return;
        if (result.ok) {
          router.refresh();
        } else {
          const returnTo = `${window.location.pathname}${window.location.search}`;
          router.replace(getRefreshFailureUrl(result.status, returnTo));
        }
      })
      .catch((error: unknown) => {
        console.error("[Auth] Unable to refresh navbar session:", error);
        if (active) {
          const returnTo = `${window.location.pathname}${window.location.search}`;
          router.replace(getRefreshFailureUrl(503, returnTo));
        }
      });

    return () => {
      active = false;
    };
  }, [needsSessionRefresh, router]);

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
