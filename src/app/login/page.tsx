"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  UserRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { invalidatePrefix } from "@/lib/clientCache";
import { SetupBanner } from "@/components/SetupBanner";
import type { Gender } from "@/types/amal";

function getNextPath(): string {
  if (typeof window === "undefined") return "/dashboard";
  const next = new URLSearchParams(window.location.search).get("next");
  // Only allow same-origin absolute paths to prevent open redirects.
  return next && next.startsWith("/") && !next.startsWith("//")
    ? next
    : "/dashboard";
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<Gender>("male");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const configured = isSupabaseConfigured();

  async function handleGoogleLogin() {
    setErrorMsg(null);
    setInfoMsg(null);

    const supabase = createClient();
    if (!supabase) {
      setErrorMsg("লগইন সেবা সাময়িকভাবে অনুপলব্ধ। কিছুক্ষণ পর আবার চেষ্টা করুন।");
      return;
    }

    setGoogleLoading(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(getNextPath())}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) {
        setErrorMsg(
          "Google লগইন এখনো চালু করা হয়নি অথবা ব্যর্থ হয়েছে। অনুগ্রহ করে ইমেইল দিয়ে প্রবেশ করুন।"
        );
        setGoogleLoading(false);
      }
    } catch {
      setErrorMsg("Google লগইনে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const supabase = createClient();
    if (!supabase) {
      setErrorMsg("লগইন সেবা সাময়িকভাবে অনুপলব্ধ। কিছুক্ষণ পর আবার চেষ্টা করুন।");
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg("ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।");
          return;
        }
        let targetPath = getNextPath();
        if (data.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", data.user.id)
            .maybeSingle();
          if (profile?.role === "admin") {
            targetPath = "/admin";
          } else if (targetPath.startsWith("/admin")) {
            targetPath = "/dashboard";
          }
        }
        invalidatePrefix("");
        router.push(targetPath);
        router.refresh();
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/auth/callback?next=/dashboard/me#password`,
          }
        );
        if (error) {
          setErrorMsg(
            "পাসওয়ার্ড সেট/রিসেট লিংক পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।"
          );
          return;
        }
        setInfoMsg(
          "আপনার ইমেইলে একটি পাসওয়ার্ড সেট/রিসেট লিংক পাঠানো হয়েছে! লিংকটিতে ক্লিক করলেই আপনি নতুন পাসওয়ার্ড সেট করতে পারবেন।"
        );
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim() || email.split("@")[0],
              gender,
            },
          },
        });
        if (error) {
          const msg = (error.message || "").toLowerCase();
          if (msg.includes("already") || msg.includes("registered")) {
            setErrorMsg(
              "এই ইমেইল দিয়ে ইতিমধ্যেই অ্যাকাউন্ট (অথবা গুগল লগইন) খোলা আছে। 'গুগল দিয়ে প্রবেশ করুন' চাপুন অথবা নিচ থেকে পাসওয়ার্ড সেট/রিসেট করুন।"
            );
          } else {
            setErrorMsg(error.message || "অ্যাকাউন্ট তৈরি করা যায়নি।");
          }
          return;
        }
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          setErrorMsg(
            "এই ইমেইলটি আগে থেকেই নিবন্ধিত (সম্ভবত গুগল দিয়ে)। 'গুগল দিয়ে প্রবেশ করুন' চাপুন অথবা নিচ থেকে পাসওয়ার্ড সেট/রিসেট করুন।"
          );
          return;
        }
        if (data.session) {
          invalidatePrefix("");
          router.push("/dashboard");
          router.refresh();
        } else {
          setInfoMsg(
            "অ্যাকাউন্ট তৈরি হয়েছে! আপনার ইমেইল ইনবক্সে যাচাইকরণ লিংক পাঠানো হলে তা নিশ্চিত করে লগইন করুন।"
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }

  function switchMode(nextMode: typeof mode) {
    setMode(nextMode);
    setErrorMsg(null);
    setInfoMsg(null);
  }

  return (
    <div className="min-h-screen bg-canvas pb-12">
      <header className="border-b border-border bg-surface px-4">
        <div className="mx-auto flex max-w-md items-center justify-between py-3">
          <Link href="/" className="flex min-h-11 items-center gap-3" aria-label="মূল পাতায় ফিরে যান">
            <Image src="/images/ikss/ikss-logo.jpg" alt="JUST IKSS" width={40} height={40} className="rounded-lg border border-border object-cover" />
            <span className="font-semibold">রিজালুল-ফজর</span>
          </Link>
          <Link href="/" className="button button-quiet">মূল পাতা</Link>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-md px-4">
        {!configured && <div className="mt-4"><SetupBanner /></div>}

        <div className="py-8">
          <div className="mb-6">
            <h1 className="text-[32px] font-semibold">
              {mode === "signup" ? "অ্যাকাউন্ট খুলুন" : mode === "reset" ? "পাসওয়ার্ড সেট করুন" : "আবার স্বাগতম"}
            </h1>
            <p className="mt-2 text-base text-muted">
              আপনার নামাজ ও আমলের হিসাব ব্যক্তিগত অ্যাকাউন্টে সংরক্ষণ করুন।
            </p>
          </div>
          <div>
            <section className="surface p-5 sm:p-6" aria-label="লগইন ও অ্যাকাউন্ট">
          {/* Fast Google OAuth Sign-In */}
          <button
            type="button"
            onClick={() => void handleGoogleLogin()}
            disabled={googleLoading || loading || !configured}
            className="button button-secondary mb-5 w-full"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>
              {googleLoading ? "Google-এ যাচ্ছে..." : "Google দিয়ে দ্রুত প্রবেশ করুন"}
            </span>
          </button>

          <div className="mb-5 flex items-center gap-3 text-[11px] font-medium text-[#667068]">
            <span className="h-px flex-1 bg-[#e8e3d7]" />
            <span>অথবা ইমেইল দিয়ে</span>
            <span className="h-px flex-1 bg-[#e8e3d7]" />
          </div>

          {/* Mode Switcher */}
          <div className="mb-6 grid grid-cols-2 gap-2" aria-label="অ্যাকাউন্ট মোড">
            <button type="button" onClick={() => switchMode("login")} aria-pressed={mode === "login"} className={`button ${mode === "login" ? "button-primary" : "button-secondary"}`}>
              লগইন করুন
            </button>
            <button type="button" onClick={() => switchMode("signup")} aria-pressed={mode === "signup"} className={`button ${mode === "signup" ? "button-primary" : "button-secondary"}`}>
              নতুন অ্যাকাউন্ট
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <label htmlFor="full-name" className="mb-1.5 block text-sm font-medium text-text">
                    আপনার নাম
                  </label>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#667068]" />
                    <input
                      id="full-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="যেমন: আহসান হাবিব"
                      className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] py-2.5 pl-10 pr-4 text-sm transition-colors focus:border-[#0e5b3a] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <fieldset>
                    <legend className="mb-1.5 block text-sm font-medium text-text">আপনি কে?</legend>
                    <div className="grid grid-cols-2 gap-3">
                      {([{ value: "male", label: "পুরুষ" }, { value: "female", label: "মহিলা" }] as const).map((option) => (
                        <label key={option.value} className="control-option">
                          <input type="radio" name="gender" value={option.value} checked={gender === option.value} onChange={() => setGender(option.value)} />
                          <span className="w-full justify-center">{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
              </>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-text">
                ইমেইল
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#667068]" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] py-2.5 pl-10 pr-4 text-sm transition-colors focus:border-[#0e5b3a] focus:bg-white"
                />
              </div>
            </div>

            {mode !== "reset" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="password" className="block text-sm font-medium text-text">
                    পাসওয়ার্ড
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => switchMode("reset")}
                      className="inline-flex min-h-[32px] items-center py-1 text-[11px] font-semibold text-[#0e5b3a] hover:underline"
                    >
                      পাসওয়ার্ড ভুলে গেছেন / সেট করুন?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#667068]" />
                  <input
                    id="password"
                    type="password"
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                    className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] py-2.5 pl-10 pr-4 text-sm transition-colors focus:border-[#0e5b3a] focus:bg-white"
                  />
                </div>
              </div>
            )}

            {mode === "reset" && (
              <div className="rounded-xl border border-[#d8ebdf] bg-[#e7f3ec] p-3 text-xs leading-relaxed text-[#1a241d]">
                <p>
                  আগে গুগল দিয়ে লগইন করে থাকলে বা পাসওয়ার্ড ভুলে গেলে আপনার ইমেইল দিন—আমরা পাসওয়ার্ড সেট করার লিংক পাঠিয়ে দেব।
                </p>
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="mt-1.5 font-semibold text-[#0e5b3a] underline"
                >
                  ← পাসওয়ার্ড দিয়ে লগইনে ফিরুন
                </button>
              </div>
            )}

            {errorMsg && (
              <p role="alert" className="notice notice-error">
                {errorMsg}
              </p>
            )}

            {infoMsg && (
              <div role="status" className="notice notice-success flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{infoMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading || !configured}
              className="button button-primary w-full"
            >
              <span>
                {loading
                  ? "অপেক্ষা করুন..."
                  : mode === "login"
                    ? "বিসমিল্লাহ, প্রবেশ করুন"
                    : mode === "reset"
                      ? "পাসওয়ার্ড সেট লিংক পাঠান"
                      : "বিসমিল্লাহ, অ্যাকাউন্ট খুলুন"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
          </section>
          </div>
        </div>
        <p className="pb-6 text-center text-sm text-muted">
          রিজালুল-ফজর · JUST Islamic Knowledge Seekers&apos; Society
        </p>
      </main>
    </div>
  );
}
