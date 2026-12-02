"use client";

import { useEffect, useState } from "react";
import { clearClientAuthSession } from "@/lib/auth/client-refresh";
import { getSafeReturnTo } from "@/lib/auth/redirect";
import { SessionLoadingSkeleton } from "./session-loading-skeleton";

export function ClearSessionBoundary() {
  const [retryCount, setRetryCount] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    clearClientAuthSession()
      .then(() => {
        if (active) {
          const loginUrl = new URL("/login", window.location.origin);
          const returnTo = getSafeReturnTo(
            `${window.location.pathname}${window.location.search}${window.location.hash}`,
          );
          if (returnTo) loginUrl.searchParams.set("returnTo", returnTo);
          window.location.replace(loginUrl.toString());
        }
      })
      .catch((error: unknown) => {
        console.error("[Auth] Unable to clear the protected session:", error);
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [retryCount]);

  if (!failed) {
    return <SessionLoadingSkeleton />;
  }

  return (
    <main className="fixed inset-0 z-[100] grid min-h-screen place-items-center bg-background p-6">
      <section className="w-full max-w-md rounded-2xl border border-border bg-white p-8 text-center">
        <h1 className="font-heading text-xl font-bold text-text">
          We couldn&apos;t finish signing you out
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Please try again to clear this session before continuing.
        </p>
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setRetryCount((count) => count + 1);
          }}
          className="mt-6 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
