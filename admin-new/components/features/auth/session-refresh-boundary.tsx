"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { refreshAuthSession } from "@/lib/auth/client-refresh";
import { ClearSessionBoundary } from "./clear-session-boundary";
import { SessionLoadingSkeleton } from "./session-loading-skeleton";

export function SessionRefreshBoundary() {
  const router = useRouter();
  const [clearSession, setClearSession] = useState(false);

  useEffect(() => {
    let active = true;

    refreshAuthSession()
      .then((result) => {
        if (!active) return;
        if (result.ok) {
          router.refresh();
        } else {
          setClearSession(true);
        }
      })
      .catch((error: unknown) => {
        console.error("[Auth] Unable to refresh session:", error);
        if (active) setClearSession(true);
      });

    return () => {
      active = false;
    };
  }, [router]);

  if (clearSession) {
    return <ClearSessionBoundary />;
  }

  return <SessionLoadingSkeleton />;
}
