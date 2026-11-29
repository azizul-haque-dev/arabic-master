import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  clearClientAuthSession,
  refreshAuthSession,
} from "./client-refresh";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("client session refresh", () => {
  it("shares one in-flight refresh request between loading boundaries", async () => {
    let calls = 0;
    let releaseRequest: (() => void) | undefined;
    globalThis.fetch = async () => {
      calls += 1;
      await new Promise<void>((resolve) => {
        releaseRequest = resolve;
      });
      return new Response(null, { status: 204 });
    };

    const firstRequest = refreshAuthSession();
    const secondRequest = refreshAuthSession();
    assert.equal(calls, 1);

    releaseRequest?.();
    assert.deepEqual(await Promise.all([firstRequest, secondRequest]), [
      { ok: true, status: 204 },
      { ok: true, status: 204 },
    ]);
  });

  it("clears the server-side session with a POST request", async () => {
    let requestUrl = "";
    let requestMethod = "";
    globalThis.fetch = async (input, init) => {
      requestUrl = String(input);
      requestMethod = init?.method ?? "";
      return new Response(null, { status: 204 });
    };

    await clearClientAuthSession();

    assert.equal(requestUrl, "/api/auth/clear-session");
    assert.equal(requestMethod, "POST");
  });

  it("surfaces failures to clear the session", async () => {
    globalThis.fetch = async () => new Response(null, { status: 500 });

    await assert.rejects(clearClientAuthSession(), /HTTP status 500/);
  });
});
