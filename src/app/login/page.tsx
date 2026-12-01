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
  ShieldCheck,
  Sparkles,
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

  return (
    <div className="min-h-screen bg-[#f5f3ec] pb-12">
      {/* Muslim Bangla Curved Emerald Header with balanced JUST Central Mosque backdrop */}
      <div className="islamic-pattern-bg relative overflow-hidden rounded-b-[2rem] px-4 pt-8 pb-12 text-center text-white shadow-sm sm:px-5 sm:pt-10 lg:pb-16">
        <Image
          src="/images/ikss/central-mosque-blue-hour.png"
          alt="যবিপ্রবি কেন্দ্রীয় মসজিদ"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[center_58%] opacity-45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#072f1d]/80 via-[#0b472d]/62 to-[#0e5b3a]/82"
        />

        <div className="relative z-10 mx-auto max-w-md lg:max-w-3xl">
          <div className="mx-auto mb-2.5 flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-white/30 bg-white p-1 shadow-sm">
            <Image
              src="/images/ikss/ikss-logo.jpg"
              alt="JUST IKSS লোগো"
              width={52}
              height={52}
              className="rounded-xl object-cover"
            />
          </div>
          <p className="text-xs font-medium tracking-wide text-emerald-100/90">
            Rijalul-Fazr · JUST Islamic Knowledge Seekers&apos; Society
          </p>
          <h1 className="mt-1 text-3xl font-bold">রিজালুল-ফজর</h1>
          <p className="mt-2 text-sm text-emerald-50/90">
            প্রতিদিনের ৫ ওয়াক্ত নামাজের হিসাব নিজের অ্যাকাউন্টে নিরাপদে সংরক্ষণ করুন।
          </p>
        </div>
      </div>

      <main className="relative z-20 mx-auto -mt-6 max-w-md px-4 lg:max-w-5xl">
        {!configured && <SetupBanner />}

        <div className="lg:grid lg:grid-cols-12 lg:items-stretch lg:gap-6">
          {/* Desktop Inspirational Mosque & Hadith Showcase Panel */}
          <aside className="hidden overflow-hidden rounded-3xl border border-[#224e38] bg-[#0e5b3a] text-white shadow-md lg:col-span-5 lg:flex lg:flex-col">
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              <Image
                src="/images/ikss/central-mosque-blue-hour.png"
                alt="যবিপ্রবি কেন্দ্রীয় মসজিদ"
                fill
                sizes="420px"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0e5b3a] via-[#0e5b3a]/25 to-transparent"
              />
              <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/35 px-3 py-1 text-[11px] font-semibold text-emerald-50 backdrop-blur-sm">
                <Sparkles className="h-3 w-3 text-[#f2d06b]" />
                যবিপ্রবি কেন্দ্রীয় মসজিদ
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <blockquote className="rounded-2xl border border-white/15 bg-white/10 p-4 text-xs leading-relaxed text-emerald-50">
                  “নিশ্চয়ই সালাত অশ্লীল ও মন্দ কাজ থেকে বিরত রাখে। আর আল্লাহর
                  স্মরণই তো সর্বশ্রেষ্ঠ।”
                  <footer className="mt-1.5 font-semibold text-amber-200">
                    — সূরা আল-আনকাবূত (২৯:৪৫)
                  </footer>
                </blockquote>

                <ul className="mt-5 space-y-2.5 text-xs text-emerald-50/90">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#f2d06b]" />
                    <span>৩০ দিনের রিজালুল-ফজর চ্যালেঞ্জ ও স্ট্রিক</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#f2d06b]" />
                    <span>৫ ওয়াক্ত, কুরআন-হাদীস ও সকাল-সন্ধ্যার জিকির</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#f2d06b]" />
                    <span>আপনার অ্যাকাউন্টে সম্পূর্ণ নিরাপদ সংরক্ষণ</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6 flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3">
                <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg">
                  <Image
                    src="/images/ikss/salah-reflection.jpg"
                    alt="সালাতে প্রশান্তি"
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                </div>
                <p className="text-[11px] leading-snug text-emerald-50/90">
                  কঠিন সময়েও সালাতেই খুঁজে নিন প্রশান্তি ও শৃঙ্খলা।
                </p>
              </div>
            </div>
          </aside>

          <div className="lg:col-span-7">
            <div className="mb-card h-full p-5 sm:p-6">
          {/* Fast Google OAuth Sign-In */}
          <button
            type="button"
            onClick={() => void handleGoogleLogin()}
            disabled={googleLoading || loading || !configured}
            className="mb-5 flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[#e8e3d7] bg-white py-3 text-sm font-semibold text-[#1a241d] shadow-xs transition-colors hover:bg-[#faf8f3] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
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
          <div className="mb-6 grid grid-cols-2 rounded-2xl bg-[#f5f3ec] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-colors active:scale-[0.98] ${
                mode === "login"
                  ? "bg-[#0e5b3a] text-white shadow-sm"
                  : "text-[#667068] hover:text-[#1a241d]"
              }`}
            >
              লগইন করুন
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-colors active:scale-[0.98] ${
                mode === "signup"
                  ? "bg-[#0e5b3a] text-white shadow-sm"
                  : "text-[#667068] hover:text-[#1a241d]"
              }`}
            >
              নতুন অ্যাকাউন্ট
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1a241d]">
                    আপনার নাম
                  </label>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#667068]" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="যেমন: আহসান হাবিব"
                      className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-[#0e5b3a] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1a241d]">
                    আপনি কে?
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setGender("male")}
                      className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors active:scale-[0.98] ${
                        gender === "male"
                          ? "border-[#0e5b3a] bg-[#e7f3ec] text-[#0e5b3a]"
                          : "border-[#e8e3d7] bg-[#faf8f3] text-[#667068]"
                      }`}
                    >
                      পুরুষ
                    </button>
                    <button
                      type="button"
                      onClick={() => setGender("female")}
                      className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors active:scale-[0.98] ${
                        gender === "female"
                          ? "border-[#0e5b3a] bg-[#e7f3ec] text-[#0e5b3a]"
                          : "border-[#e8e3d7] bg-[#faf8f3] text-[#667068]"
                      }`}
                    >
                      মহিলা
                    </button>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1a241d]">
                ইমেইল
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#667068]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-[#0e5b3a] focus:bg-white"
                />
              </div>
            </div>

            {mode !== "reset" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="block text-sm font-medium text-[#1a241d]">
                    পাসওয়ার্ড
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("reset");
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="inline-flex min-h-[32px] items-center py-1 text-[11px] font-semibold text-[#0e5b3a] hover:underline"
                    >
                      পাসওয়ার্ড ভুলে গেছেন / সেট করুন?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#667068]" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                    className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-[#0e5b3a] focus:bg-white"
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
                  onClick={() => {
                    setMode("login");
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="mt-1.5 font-semibold text-[#0e5b3a] underline"
                >
                  ← পাসওয়ার্ড দিয়ে লগইনে ফিরুন
                </button>
              </div>
            )}

            {errorMsg && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {errorMsg}
              </p>
            )}

            {infoMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{infoMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !configured}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0e5b3a] py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0b492e] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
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

          <div className="mt-5 text-center">
            <Link
              href="/"
              className="inline-flex min-h-[34px] items-center px-3 py-1 text-xs font-medium text-[#667068] hover:text-[#0e5b3a]"
            >
              ← মূল পাতায় ফিরে যান
            </Link>
          </div>
            </div>
            <p className="mt-6 text-center text-[11px] text-[#667068]">
              রিজালুল-ফজর · ৩০ দিনের ফজর ও ৫ ওয়াক্ত নামাজ ক্যাম্পেইন (JUST IKSS)
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
