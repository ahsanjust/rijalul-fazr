"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink } from "lucide-react";
import {
  buildMobileAuthDeepLink,
  isCapacitorNative,
  sanitizeMobileNextPath,
} from "@/lib/capacitorClient";
import { createClient } from "@/lib/supabase/client";

export default function MobileAuthCompletePage() {
  const [deepLinkUrl, setDeepLinkUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    const rawHash = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : window.location.hash;
    const params = new URLSearchParams(rawHash);
    const accessToken = params.get("at") ?? "";
    const refreshToken = params.get("rt") ?? "";
    const nextPath = sanitizeMobileNextPath(params.get("next"));

    // Scrub tokens from address bar immediately.
    window.history.replaceState(null, "", "/auth/mobile-complete");

    if (!accessToken || !refreshToken) {
      queueMicrotask(() => {
        if (active) setFailed(true);
      });
      return () => {
        active = false;
      };
    }

    if (isCapacitorNative()) {
      const supabase = createClient();
      if (supabase) {
        void supabase.auth
          .setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          })
          .then(({ error }) => {
            window.location.replace(error ? "/login?error=oauth" : nextPath);
          });
      }
      return () => {
        active = false;
      };
    }

    const appLink = buildMobileAuthDeepLink({
      accessToken,
      refreshToken,
      nextPath,
    });
    queueMicrotask(() => {
      if (!active) return;
      setDeepLinkUrl(appLink);
      window.location.replace(appLink);
    });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--canvas)] px-5 py-10">
      <div className="surface-card w-full max-w-md p-6 text-center sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        {failed ? (
          <>
            <h1 className="text-xl font-bold text-[var(--ink)]">
              সেশন পাওয়া যায়নি
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
              লগইন তথ্য অসম্পূর্ণ ছিল। অনুগ্রহ করে আবার চেষ্টা করুন।
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-[var(--on-brand)]"
            >
              লগইন পেজে ফিরে যান
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold text-[var(--ink)]">
              গুগল লগইন সম্পন্ন হয়েছে
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
              রিজালুল-ফজর অ্যাপে ফিরে যাচ্ছে। কয়েক সেকেন্ডের মধ্যে অটোমেটিক না খুললে
              নিচের বাটনে ট্যাপ করুন।
            </p>
            {deepLinkUrl && (
              <a
                href={deepLinkUrl}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-[var(--on-brand)] shadow-[var(--shadow-brand)]"
              >
                অ্যাপে ফিরে যান
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
          </>
        )}
      </div>
    </main>
  );
}
