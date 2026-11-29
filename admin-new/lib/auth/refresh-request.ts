const RETRY_DELAYS_MS = [1_000, 2_000] as const;
const MAX_ATTEMPTS = RETRY_DELAYS_MS.length + 1;

type Wait = (milliseconds: number) => Promise<void>;

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function shouldRetry(status: number): boolean {
  return status === 401 || status === 403 || status >= 500;
}

export async function fetchRefreshTokenWithRetry(
  url: string,
  refreshToken: string,
  timeoutMs: number,
  fetcher: typeof fetch = fetch,
  waitBeforeRetry: Wait = wait,
): Promise<Response> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetcher(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-client-type": "nextjs",
        },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!shouldRetry(response.status) || attempt === MAX_ATTEMPTS) {
        return response;
      }
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) {
        throw error;
      }
    }

    await waitBeforeRetry(RETRY_DELAYS_MS[attempt - 1]);
  }

  throw new Error("Refresh retry loop ended unexpectedly");
}

export async function clearSessionIfRefreshRejected(
  response: Response,
  clearSession: () => Promise<void>,
): Promise<boolean> {
  if (response.status !== 401 && response.status !== 403) {
    return false;
  }

  await clearSession();
  return true;
}
