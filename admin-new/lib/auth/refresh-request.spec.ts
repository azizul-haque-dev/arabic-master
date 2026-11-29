import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clearSessionIfRefreshRejected,
  fetchRefreshTokenWithRetry,
} from "./refresh-request";

describe("refresh token request retries", () => {
  it("retries a rejected token and succeeds on the next attempt", async () => {
    const statuses = [401, 200];
    const delays: number[] = [];
    let attempts = 0;

    const response = await fetchRefreshTokenWithRetry(
      "https://api.example.test/auth/refresh",
      "refresh-token",
      10_000,
      async () => {
        attempts += 1;
        return new Response(null, { status: statuses.shift() ?? 500 });
      },
      async (milliseconds) => {
        delays.push(milliseconds);
      },
    );

    assert.equal(response.status, 200);
    assert.equal(attempts, 2);
    assert.deepEqual(delays, [1_000]);
  });

  it("stops after three attempts and returns the final rejected response", async () => {
    const statuses = [503, 401, 403];
    const delays: number[] = [];
    let attempts = 0;

    const response = await fetchRefreshTokenWithRetry(
      "https://api.example.test/auth/refresh",
      "refresh-token",
      10_000,
      async () => {
        attempts += 1;
        return new Response(null, { status: statuses.shift() ?? 500 });
      },
      async (milliseconds) => {
        delays.push(milliseconds);
      },
    );

    assert.equal(response.status, 403);
    assert.equal(attempts, 3);
    assert.deepEqual(delays, [1_000, 2_000]);
  });

  it("returns a final service error after all retries", async () => {
    const statuses = [500, 503, 503];
    const delays: number[] = [];
    let attempts = 0;

    const response = await fetchRefreshTokenWithRetry(
      "https://api.example.test/auth/refresh",
      "refresh-token",
      10_000,
      async () => {
        attempts += 1;
        return new Response(null, { status: statuses.shift() ?? 500 });
      },
      async (milliseconds) => {
        delays.push(milliseconds);
      },
    );

    assert.equal(response.status, 503);
    assert.equal(attempts, 3);
    assert.deepEqual(delays, [1_000, 2_000]);
  });

  it("retries network errors and throws after the final failed attempt", async () => {
    const delays: number[] = [];
    let attempts = 0;

    await assert.rejects(
      fetchRefreshTokenWithRetry(
        "https://api.example.test/auth/refresh",
        "refresh-token",
        10_000,
        async () => {
          attempts += 1;
          throw new TypeError("network unavailable");
        },
        async (milliseconds) => {
          delays.push(milliseconds);
        },
      ),
      /network unavailable/,
    );

    assert.equal(attempts, 3);
    assert.deepEqual(delays, [1_000, 2_000]);
  });

  it("clears the session only for a final explicit refresh rejection", async () => {
    let clearCalls = 0;
    const clearSession = async () => {
      clearCalls += 1;
    };

    assert.equal(
      await clearSessionIfRefreshRejected(
        new Response(null, { status: 403 }),
        clearSession,
      ),
      true,
    );
    assert.equal(
      await clearSessionIfRefreshRejected(
        new Response(null, { status: 503 }),
        clearSession,
      ),
      false,
    );
    assert.equal(clearCalls, 1);
  });
});
