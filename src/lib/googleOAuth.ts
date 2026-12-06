import { createHash, randomBytes } from "node:crypto";

export const GOOGLE_OAUTH_STATE_COOKIE = "rf_google_oauth_state";
export const GOOGLE_OAUTH_NONCE_COOKIE = "rf_google_oauth_nonce";
export const GOOGLE_OAUTH_NEXT_COOKIE = "rf_google_oauth_next";
export const GOOGLE_OAUTH_MOBILE_COOKIE = "rf_google_oauth_mobile";

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function sanitizeAuthNextPath(rawNext: string | null | undefined): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

export function resolveRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const isLocal = process.env.NODE_ENV === "development";

  if (!isLocal && forwardedHost) {
    const proto = forwardedProto === "http" || forwardedProto === "https" ? forwardedProto : "https";
    return `${proto}://${forwardedHost}`;
  }
  return url.origin;
}

export function generateOAuthToken(byteLength = 32): string {
  return randomBytes(byteLength).toString("hex");
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function buildGoogleAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  hashedNonce: string;
}): string {
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", params.clientId);
  authUrl.searchParams.set("redirect_uri", params.redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", params.state);
  authUrl.searchParams.set("nonce", params.hashedNonce);
  authUrl.searchParams.set("prompt", "select_account");
  return authUrl.toString();
}

export function resolvePostAuthDestination(params: {
  nextPath: string;
  isAdmin: boolean;
  baseOrigin: string;
}): string {
  const safeNext = sanitizeAuthNextPath(params.nextPath);
  const parsedNext = new URL(safeNext, params.baseOrigin);
  const apkParam = parsedNext.searchParams.get("apk");

  if (params.isAdmin) {
    return apkParam ? `/admin?apk=${encodeURIComponent(apkParam)}` : "/admin";
  }
  return safeNext.startsWith("/admin") ? "/dashboard" : safeNext;
}

/**
 * Builds the first-party handoff URL used by the Android Capacitor Browser tab.
 * Session tokens are passed in the URL fragment so they do not appear in HTTP
 * server logs during navigation.
 */
export function buildMobileAuthHandoffUrl(params: {
  baseOrigin: string;
  accessToken: string;
  refreshToken: string;
  destination: string;
}): string {
  const fragment = new URLSearchParams({
    at: params.accessToken,
    rt: params.refreshToken,
    next: sanitizeAuthNextPath(params.destination),
  });
  return `${params.baseOrigin}/auth/mobile-complete#${fragment.toString()}`;
}
