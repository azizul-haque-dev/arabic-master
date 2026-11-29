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

export async function clearClientAuthSession(): Promise<void> {
  const response = await fetch("/api/auth/clear-session", {
    method: "POST",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Session cleanup returned HTTP status ${response.status}`);
  }
}
