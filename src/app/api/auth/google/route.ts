import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  buildGoogleAuthorizeUrl,
  generateOAuthToken,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_MOBILE_COOKIE,
  GOOGLE_OAUTH_NEXT_COOKIE,
  GOOGLE_OAUTH_NONCE_COOKIE,
  GOOGLE_OAUTH_STATE_COOKIE,
  resolveRequestOrigin,
  sanitizeAuthNextPath,
  sha256Hex,
} from "@/lib/googleOAuth";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const baseOrigin = resolveRequestOrigin(request);
  const nextPath = sanitizeAuthNextPath(searchParams.get("next"));
  const isMobile = searchParams.get("mobile") === "1";
  const googleConfig = getGoogleOAuthConfig();

  // When GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET are configured, run direct
  // first-party OAuth against our own domain so Google displays rijalul-fazr.bond
  // instead of *.supabase.co. Otherwise keep standard Supabase OAuth working seamlessly.
  if (googleConfig) {
    const state = generateOAuthToken(24);
    const rawNonce = generateOAuthToken(32);
    const hashedNonce = sha256Hex(rawNonce);

    const cookieStore = await cookies();
    const isSecure = baseOrigin.startsWith("https://");
    const cookieOpts = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: isSecure,
      path: "/",
      maxAge: 600,
    };

    cookieStore.set(GOOGLE_OAUTH_STATE_COOKIE, state, cookieOpts);
    cookieStore.set(GOOGLE_OAUTH_NONCE_COOKIE, rawNonce, cookieOpts);
    cookieStore.set(GOOGLE_OAUTH_NEXT_COOKIE, nextPath, cookieOpts);
    cookieStore.set(GOOGLE_OAUTH_MOBILE_COOKIE, isMobile ? "1" : "0", cookieOpts);

    const authorizeUrl = buildGoogleAuthorizeUrl({
      clientId: googleConfig.clientId,
      redirectUri: `${baseOrigin}/api/auth/google/callback`,
      state,
      hashedNonce,
    });

    return NextResponse.redirect(authorizeUrl);
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
  }

  const callbackQuery = new URLSearchParams({ next: nextPath });
  if (isMobile) {
    callbackQuery.set("mobile", "1");
  }
  const redirectTo = `${baseOrigin}/auth/callback?${callbackQuery.toString()}`;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error || !data?.url) {
    return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
  }

  return NextResponse.redirect(data.url);
}
