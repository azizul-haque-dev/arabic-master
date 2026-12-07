import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { forgotPasswordAction } from "./forgot-password-action";

const originalFetch = globalThis.fetch;
const envKeys = [
  "GMAIL_USER",
  "GMAIL_PASS",
  "APP_BASE_URL",
  "PASSWORD_RESET_HANDOFF_SECRET",
] as const;
const originalEnv = new Map(envKeys.map((key) => [key, process.env[key]]));

function configureEmail() {
  process.env.GMAIL_USER = "mailer@gmail.com";
  process.env.GMAIL_PASS = "gmail-app-password";
  process.env.PASSWORD_RESET_HANDOFF_SECRET = "s".repeat(32);
  delete process.env.APP_BASE_URL;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const key of envKeys) {
    const value = originalEnv.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("forgotPasswordAction", () => {
  it("uses the protected API handoff and returns a generic notice for unknown accounts", async () => {
    configureEmail();
    let requestHeader: string | null = null;
    globalThis.fetch = async (_input, init) => {
      requestHeader = new Headers(init?.headers).get(
        "x-password-reset-handoff",
      );
      return new Response(JSON.stringify({ data: { resetToken: null } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const result = await forgotPasswordAction({ email: "unknown@example.com" });

    assert.equal(requestHeader, "s".repeat(32));
    assert.equal(result.success, true);
    if (result.success) {
      assert.match(result.message, /if an account exists/i);
      assert.doesNotMatch(result.message, /resetToken/i);
    }
  });

  it("does not report success when the API fails", async () => {
    configureEmail();
    globalThis.fetch = async () => new Response(null, { status: 503 });

    const result = await forgotPasswordAction({ email: "user@example.com" });

    assert.equal(result.success, false);
  });
});
