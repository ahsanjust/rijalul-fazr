import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGoogleAuthorizeUrl,
  buildMobileAuthHandoffUrl,
  resolvePostAuthDestination,
  sanitizeAuthNextPath,
  sha256Hex,
} from "../src/lib/googleOAuth";
import { buildMobileAuthDeepLink } from "../src/lib/capacitorClient";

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

test("resolvePostAuthDestination preserves apk flag for admins and blocks admin path for members", () => {
  assert.equal(
    resolvePostAuthDestination({
      nextPath: "/dashboard?apk=3",
      isAdmin: true,
      baseOrigin: "https://www.rijalul-fazr.bond",
    }),
    "/admin?apk=3"
  );
  assert.equal(
    resolvePostAuthDestination({
      nextPath: "/admin",
      isAdmin: false,
      baseOrigin: "https://www.rijalul-fazr.bond",
    }),
    "/dashboard"
  );
});

test("mobile OAuth handoff passes tokens in fragment and converts to custom scheme deep link", () => {
  const handoff = new URL(
    buildMobileAuthHandoffUrl({
      baseOrigin: "https://www.rijalul-fazr.bond",
      accessToken: "at-123",
      refreshToken: "rt-456",
      destination: "/dashboard?apk=3",
    })
  );
  assert.equal(handoff.pathname, "/auth/mobile-complete");
  assert.equal(handoff.search, "");
  const frag = new URLSearchParams(handoff.hash.slice(1));
  assert.equal(frag.get("at"), "at-123");
  assert.equal(frag.get("rt"), "rt-456");
  assert.equal(frag.get("next"), "/dashboard?apk=3");

  const deepLink = buildMobileAuthDeepLink({
    accessToken: "at-123",
    refreshToken: "rt-456",
    nextPath: "https://evil.com",
  });
  assert.ok(deepLink.startsWith("bondrijalul://auth-callback?"));
  const dl = new URL(deepLink);
  assert.equal(dl.searchParams.get("next"), "/dashboard");
});
