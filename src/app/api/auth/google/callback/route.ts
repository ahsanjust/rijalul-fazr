import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  buildMobileAuthHandoffUrl,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_MOBILE_COOKIE,
  GOOGLE_OAUTH_NEXT_COOKIE,
  GOOGLE_OAUTH_NONCE_COOKIE,
  GOOGLE_OAUTH_STATE_COOKIE,
  resolvePostAuthDestination,
  resolveRequestOrigin,
  sanitizeAuthNextPath,
} from "@/lib/googleOAuth";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const baseOrigin = resolveRequestOrigin(request);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;
  const rawNonce = cookieStore.get(GOOGLE_OAUTH_NONCE_COOKIE)?.value;
  const nextPath = sanitizeAuthNextPath(
    cookieStore.get(GOOGLE_OAUTH_NEXT_COOKIE)?.value
  );
  const isMobile = cookieStore.get(GOOGLE_OAUTH_MOBILE_COOKIE)?.value === "1";

  // Clear temporary OAuth cookies immediately regardless of outcome.
  cookieStore.delete(GOOGLE_OAUTH_STATE_COOKIE);
  cookieStore.delete(GOOGLE_OAUTH_NONCE_COOKIE);
  cookieStore.delete(GOOGLE_OAUTH_NEXT_COOKIE);
  cookieStore.delete(GOOGLE_OAUTH_MOBILE_COOKIE);

  if (
    oauthError ||
    !code ||
    !state ||
    !expectedState ||
    state !== expectedState ||
    !rawNonce
  ) {
    return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
  }

  const googleConfig = getGoogleOAuthConfig();
  if (!googleConfig) {
    return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: googleConfig.clientId,
        client_secret: googleConfig.clientSecret,
        redirect_uri: `${baseOrigin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
    }

    const tokenJson = (await tokenRes.json().catch(() => null)) as {
      id_token?: string;
      access_token?: string;
    } | null;

    if (!tokenJson?.id_token) {
      return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
    }

    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
    }

    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: tokenJson.id_token,
      access_token: tokenJson.access_token,
      nonce: rawNonce,
    });

    if (error || !data.user) {
      return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .maybeSingle();

    const isAdmin = profile?.role === "admin";
    const destination = resolvePostAuthDestination({
      nextPath,
      isAdmin,
      baseOrigin,
    });

    if (isMobile && data.session) {
      return NextResponse.redirect(
        buildMobileAuthHandoffUrl({
          baseOrigin,
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          destination,
        })
      );
    }

    return NextResponse.redirect(`${baseOrigin}${destination}`);
  } catch {
    return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
  }
}
