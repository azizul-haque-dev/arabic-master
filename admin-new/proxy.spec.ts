import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { GET as sessionUnavailable } from "./app/(public)/session-unavailable/route";
import { proxy } from "./proxy";

const originalFetch = globalThis.fetch;
const expiredAccessToken = "e30.eyJleHAiOjEwMDB9.sig";
const validAccessToken = `e30.${Buffer.from(
  JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }),
).toString("base64url")}.sig`;

function request(pathname: string): NextRequest {
  return new NextRequest(`https://arabic-master.test${pathname}`, {
    headers: {
      cookie: `session_token=${expiredAccessToken}; refresh_token=refresh`,
    },
  });
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("proxy session handling", () => {
  it("does not block a public landing page on token refresh", async () => {
    let refreshCalls = 0;
    globalThis.fetch = async () => {
      refreshCalls += 1;
      return new Response(null, { status: 500 });
    };

    const response = await proxy(request("/"));

    assert.equal(response.status, 200);
    assert.equal(refreshCalls, 0);
  });

  it("lets a protected page render its refresh skeleton without refreshing in the proxy", async () => {
    let refreshCalls = 0;
    globalThis.fetch = async () => {
      refreshCalls += 1;
      return new Response(null, { status: 503 });
    };

    const response = await proxy(request("/admin/arabic-entities"));

    assert.equal(response.status, 200);
    assert.equal(refreshCalls, 0);
    assert.equal(response.headers.get("set-cookie"), null);
  });

  it("leaves API authentication and refresh handling to route handlers", async () => {
    let refreshCalls = 0;
    globalThis.fetch = async () => {
      refreshCalls += 1;
      return new Response(null, { status: 503 });
    };

    const response = await proxy(request("/api/content"));

    assert.equal(response.status, 200);
    assert.equal(refreshCalls, 0);
  });

  it("keeps unauthenticated API requests unauthorized without refreshing", async () => {
    let refreshCalls = 0;
    globalThis.fetch = async () => {
      refreshCalls += 1;
      return new Response(null, { status: 503 });
    };
    const apiRequest = new NextRequest("https://arabic-master.test/api/content");

    const response = await proxy(apiRequest);

    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      success: false,
      error: "Unauthorized",
    });
    assert.equal(refreshCalls, 0);
  });

  it("clears cookies and redirects to login when a protected request has no refresh token", async () => {
    const protectedRequest = new NextRequest(
      "https://arabic-master.test/admin/arabic-entities?page=2&filter=active",
      { headers: { cookie: `session_token=${expiredAccessToken}` } },
    );

    const response = await proxy(protectedRequest);
    const loginUrl = new URL(response.headers.get("location") ?? "");

    assert.equal(response.status, 307);
    assert.equal(loginUrl.pathname, "/login");
    assert.equal(
      loginUrl.searchParams.get("returnTo"),
      "/admin/arabic-entities?page=2&filter=active",
    );
    assert.match(response.headers.get("set-cookie") ?? "", /session_token=/);
    assert.match(
      response.headers.get("set-cookie") ?? "",
      /Expires=Thu, 01 Jan 1970 00:00:00 GMT/,
    );
  });

  it("does not refresh an expired session on an auth entry route in the proxy", async () => {
    let refreshCalls = 0;
    globalThis.fetch = async () => {
      refreshCalls += 1;
      return new Response(null, { status: 500 });
    };
    const loginRequest = new NextRequest("https://arabic-master.test/login", {
      headers: {
        cookie: `session_token=${expiredAccessToken}; refresh_token=refresh; user=${JSON.stringify({ role: "ADMIN" })}`,
      },
    });
    const response = await proxy(loginRequest);

    assert.equal(response.status, 200);
    assert.equal(refreshCalls, 0);
  });

  it("does not perform backend session verification for a valid local token", async () => {
    let refreshCalls = 0;
    globalThis.fetch = async () => {
      refreshCalls += 1;
      return new Response(null, { status: 401 });
    };
    const protectedRequest = new NextRequest(
      "https://arabic-master.test/profile",
      {
        headers: { cookie: `session_token=${validAccessToken}; refresh_token=refresh` },
      },
    );

    const response = await proxy(protectedRequest);

    assert.equal(response.status, 200);
    assert.equal(refreshCalls, 0);
  });

  it("sends regular users to their profile after login", async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ data: { user: { role: "USER" } } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    const loginRequest = new NextRequest("https://arabic-master.test/login", {
      headers: {
        cookie: `session_token=${validAccessToken}; user=${JSON.stringify({ role: "USER" })}`,
      },
    });

    const response = await proxy(loginRequest);

    assert.equal(response.status, 307);
    assert.match(response.headers.get("location") ?? "", /\/profile/);
  });

  it("returns authenticated users to a safe requested page", async () => {
    const loginRequest = new NextRequest(
      "https://arabic-master.test/login?returnTo=%2Fwords%3Fsearch%3Dkitab",
      {
        headers: {
          cookie: `session_token=${validAccessToken}; user=${JSON.stringify({ role: "USER" })}`,
        },
      },
    );

    const response = await proxy(loginRequest);

    assert.equal(response.status, 307);
    assert.equal(
      response.headers.get("location"),
      "https://arabic-master.test/words?search=kitab",
    );
  });

  it("rejects external retry destinations on the temporary error route", async () => {
    const response = sessionUnavailable(
      new NextRequest(
        "https://arabic-master.test/session-unavailable?returnTo=%2F%2Fevil.example",
      ),
    );
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(html, /href="\/">Try again/);
    assert.doesNotMatch(html, /href="\/\/evil\.example"/);
  });

  it("shows a recoverable failure without clearing cookies or auto-retrying", async () => {
    const response = sessionUnavailable(
      new NextRequest(
        "https://arabic-master.test/session-unavailable?returnTo=%2Fadmin%2Fwords",
      ),
    );
    const html = await response.text();

    assert.match(html, /id="session-unavailable" role="status" aria-live="polite"/);
    assert.match(html, /id="session-error-title">We couldn&apos;t verify your session/);
    assert.match(html, /Your session cookies have not been removed/);
    assert.match(html, /id="try-again" class="primary" href="\/admin\/words">Try again/);
    assert.match(html, /href="\/login">Sign in/);
    assert.doesNotMatch(html, /sessionStorage|setTimeout|session_retry_count/);
  });
});
