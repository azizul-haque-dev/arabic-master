import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getPostLoginRedirect, getSafeReturnTo } from "./redirect";

describe("post-login redirects", () => {
  it("preserves safe internal paths, queries, and fragments", () => {
    assert.equal(
      getPostLoginRedirect("USER", "/words?search=kitab#results"),
      "/words?search=kitab#results",
    );
  });

  it("rejects external and authentication destinations", () => {
    assert.equal(getSafeReturnTo("//evil.example/path"), undefined);
    assert.equal(getSafeReturnTo("https://evil.example/path"), undefined);
    assert.equal(getSafeReturnTo("/public/..//evil.example/path"), undefined);
    assert.equal(getSafeReturnTo("/login?returnTo=%2Fadmin"), undefined);
  });

  it("uses the role landing page when the destination is inaccessible", () => {
    assert.equal(
      getPostLoginRedirect("USER", "/admin/words"),
      "/profile",
    );
    assert.equal(
      getPostLoginRedirect("USER", "/admin%2Fwords"),
      "/profile",
    );
    assert.equal(
      getPostLoginRedirect("ADMIN", "/admin/words"),
      "/admin/words",
    );
  });

  it("sends administrators and content managers to the dashboard by default", () => {
    assert.equal(getPostLoginRedirect("ADMIN"), "/admin");
    assert.equal(getPostLoginRedirect("CONTENT_MANAGER"), "/admin");
  });
});
