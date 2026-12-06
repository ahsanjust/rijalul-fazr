import { NextResponse } from "next/server";
import {
  buildMobileAuthHandoffUrl,
  resolvePostAuthDestination,
  resolveRequestOrigin,
  sanitizeAuthNextPath,
} from "@/lib/googleOAuth";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const next = sanitizeAuthNextPath(searchParams.get("next"));
  const isMobile = searchParams.get("mobile") === "1";
  const baseOrigin = resolveRequestOrigin(request);

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .maybeSingle();

        const destination = resolvePostAuthDestination({
          nextPath: next,
          isAdmin: profile?.role === "admin",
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
      }
    }
  }

  return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
}
