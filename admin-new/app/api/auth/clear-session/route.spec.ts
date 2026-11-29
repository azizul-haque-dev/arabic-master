import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clearSessionResponse } from "../../../../lib/auth/clear-session-response";

describe("clear session route", () => {
  it("clears the session and prevents caching", async () => {
    let clearCalled = false;
    const response = await clearSessionResponse(async () => {
      clearCalled = true;
    });

    assert.equal(clearCalled, true);
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  });

  it("surfaces session cleanup errors", async () => {
    await assert.rejects(
      clearSessionResponse(async () => {
        throw new Error("cookie cleanup failed");
      }),
      /cookie cleanup failed/,
    );
  });
});
