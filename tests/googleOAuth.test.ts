import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGoogleAuthorizeUrl,
  sanitizeAuthNextPath,
  sha256Hex,
} from "../src/lib/googleOAuth";

test("sanitizeAuthNextPath rejects external or protocol-relative redirects", () => {
  assert.equal(sanitizeAuthNextPath(null), "/dashboard");
  assert.equal(sanitizeAuthNextPath("https://evil.com"), "/dashboard");
  assert.equal(sanitizeAuthNextPath("//evil.com"), "/dashboard");
  assert.equal(sanitizeAuthNextPath("/dashboard?apk=2"), "/dashboard?apk=2");
});

test("sha256Hex produces lowercase 64-char hex digest matching GoTrue nonce verification", () => {
  const digest = sha256Hex("test-raw-nonce");
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.equal(digest, sha256Hex("test-raw-nonce"));
});

test("buildGoogleAuthorizeUrl points redirect_uri at first-party domain", () => {
  const url = new URL(
    buildGoogleAuthorizeUrl({
      clientId: "client-123.apps.googleusercontent.com",
      redirectUri: "https://www.rijalul-fazr.bond/api/auth/google/callback",
      state: "state-abc",
      hashedNonce: sha256Hex("raw-nonce"),
    })
  );

  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(
    url.searchParams.get("redirect_uri"),
    "https://www.rijalul-fazr.bond/api/auth/google/callback"
  );
  assert.equal(url.searchParams.get("client_id"), "client-123.apps.googleusercontent.com");
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("scope"), "openid email profile");
});
