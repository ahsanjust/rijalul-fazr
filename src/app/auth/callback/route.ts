import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isEmailInAdminList } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/dashboard";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/dashboard";

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  const baseOrigin =
    !isLocal && forwardedHost ? `https://${forwardedHost}` : origin;

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.user) {
        let destination = next;
        if (isEmailInAdminList(data.user.email)) {
          destination = "/admin";
        } else {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", data.user.id)
            .maybeSingle();
          if (profile?.role === "admin") {
            destination = "/admin";
          }
        }
        return NextResponse.redirect(`${baseOrigin}${destination}`);
      }
    }
  }

  return NextResponse.redirect(`${baseOrigin}/login?error=oauth`);
}
