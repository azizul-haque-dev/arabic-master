"use client";

interface SessionRefreshResult {
  ok: boolean;
  status: number;
}

let refreshRequest: Promise<SessionRefreshResult> | null = null;

export function refreshAuthSession(): Promise<SessionRefreshResult> {
  if (!refreshRequest) {
    refreshRequest = fetch("/api/auth/refresh", {
      method: "POST",
      cache: "no-store",
    })
      .then((response) => ({
        ok: response.ok,
        status: response.status,
      }))
      .finally(() => {
        refreshRequest = null;
      });
  }

  return refreshRequest;
}
