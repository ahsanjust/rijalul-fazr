"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  isCapacitorNative,
  sanitizeMobileNextPath,
  type CapacitorPluginListenerHandle,
} from "@/lib/capacitorClient";

/**
 * Attaches native Capacitor Android listeners when running inside the v3 shell:
 * 1) Handles `bondrijalul://auth-callback` deep links returned from Google OAuth
 *    inside Chrome Custom Tabs, closes the tab, stores the Supabase session in
 *    the WebView cookie jar, and navigates to the destination route.
 * 2) Routes hardware Android back button cleanly through browser history before
 *    exiting the app on root screens.
 */
export function CapacitorBridge() {
  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    if (typeof window !== "undefined" && window.RfAndroidBridge?.notifyAppReady) {
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          window.RfAndroidBridge?.notifyAppReady?.();
        });
      });
    }

    if (!isCapacitorNative()) {
      return () => {
        if (raf1) window.cancelAnimationFrame(raf1);
        if (raf2) window.cancelAnimationFrame(raf2);
      };
    }

    const appPlugin = window.Capacitor?.Plugins?.App;
    const browserPlugin = window.Capacitor?.Plugins?.Browser;
    if (!appPlugin?.addListener) {
      return () => {
        if (raf1) window.cancelAnimationFrame(raf1);
        if (raf2) window.cancelAnimationFrame(raf2);
      };
    }

    let active = true;
    const handles: CapacitorPluginListenerHandle[] = [];

    const register = async () => {
      const urlHandle = await Promise.resolve(
        appPlugin.addListener("appUrlOpen", async ({ url }) => {
          if (!active || !url) return;
          if (!url.startsWith("bondrijalul://auth-callback")) return;

          try {
            await browserPlugin?.close?.();
          } catch {
            // Browser tab may already be dismissed by the user/OS.
          }

          try {
            const parsed = new URL(url);
            const accessToken = parsed.searchParams.get("at") ?? "";
            const refreshToken = parsed.searchParams.get("rt") ?? "";
            const nextPath = sanitizeMobileNextPath(parsed.searchParams.get("next"));

            const supabase = createClient();
            if (supabase && accessToken && refreshToken) {
              const { error } = await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
              });
              if (error) {
                window.location.replace("/login?error=oauth");
                return;
              }
            }

            window.location.replace(nextPath);
          } catch {
            window.location.replace("/login?error=oauth");
          }
        })
      );

      if (active) {
        handles.push(urlHandle);
      } else {
        await urlHandle.remove();
        return;
      }

      const backHandle = await Promise.resolve(
        appPlugin.addListener("backButton", ({ canGoBack }) => {
          if (!active) return;
          if (canGoBack) {
            window.history.back();
          } else {
            void appPlugin.exitApp?.();
          }
        })
      );

      if (active) {
        handles.push(backHandle);
      } else {
        await backHandle.remove();
      }
    };

    void register();

    return () => {
      active = false;
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      for (const h of handles) {
        void h.remove();
      }
    };
  }, []);

  return null;
}
