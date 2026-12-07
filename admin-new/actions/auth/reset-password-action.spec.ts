import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { resetPasswordAction } from "./reset-password-action";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("resetPasswordAction", () => {
  it("sends the API's newPassword field and returns its success message", async () => {
    let requestBody: unknown;
    globalThis.fetch = async (_input, init) => {
      requestBody = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          success: true,
          data: { message: "Password has been reset. Please log in again." },
          message: "Success",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const result = await resetPasswordAction({
      token: "reset-token",
      password: "new-password",
      confirmPassword: "new-password",
    });

    assert.deepEqual(requestBody, {
      token: "reset-token",
      newPassword: "new-password",
    });
    assert.deepEqual(result, {
      success: true,
      message: "Password has been reset. Please log in again.",
    });
  });
});
