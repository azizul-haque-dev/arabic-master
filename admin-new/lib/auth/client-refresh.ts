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

export function getRefreshFailureUrl(
  status: number,
  returnTo: string,
): string {
  if (status === 401 || status === 403) {
    return "/login";
  }

  return `/session-unavailable?returnTo=${encodeURIComponent(returnTo)}`;
}
