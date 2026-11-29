"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { refreshAuthSession } from "@/lib/auth/client-refresh";

export function SessionLoadingSkeleton() {
  return (
    <main
      className="fixed inset-0 z-[100] min-h-screen bg-background p-4 sm:p-8"
      role="status"
      aria-live="polite"
      aria-label="Checking your session"
    >
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl gap-6">
        <div className="hidden w-64 shrink-0 animate-pulse rounded-2xl bg-neutral-bg lg:block" />
        <div className="flex-1 space-y-6">
          <div className="h-12 w-full animate-pulse rounded-xl bg-neutral-bg" />
          <div className="h-96 w-full animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    </main>
  );
}

export function SessionRefreshBoundary() {
  const router = useRouter();
  const [retryCount, setRetryCount] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    refreshAuthSession()
      .then((result) => {
        if (!active) return;
        if (result.ok) {
          router.refresh();
        } else if (result.status === 401 || result.status === 403) {
          router.refresh();
        } else {
          setFailed(true);
        }
      })
      .catch((error: unknown) => {
        console.error("[Auth] Unable to refresh session:", error);
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [retryCount, router]);

  if (!failed) {
    return <SessionLoadingSkeleton />;
  }

  return (
    <main className="fixed inset-0 z-[100] grid min-h-screen place-items-center bg-background p-6">
      <section className="w-full max-w-md rounded-2xl border border-border bg-white p-8 text-center">
        <h1 className="font-heading text-xl font-bold text-text">
          We couldn&apos;t verify your session
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          This may be temporary. Your session has not been removed.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setRetryCount((count) => count + 1);
            }}
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
          >
            Try again
          </button>
          <a
            href="/login"
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text hover:bg-neutral-bg"
          >
            Sign in
          </a>
        </div>
      </section>
    </main>
  );
}
