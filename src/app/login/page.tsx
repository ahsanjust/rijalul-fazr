"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Lock, Mail, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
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
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<Gender>("male");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const configured = isSupabaseConfigured();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const supabase = createClient();
    if (!supabase) {
      setErrorMsg("Supabase এনভায়রনমেন্ট সেটআপ করা হয়নি।");
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg("ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।");
          return;
        }
        router.push(getNextPath());
        router.refresh();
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
          setErrorMsg(error.message || "অ্যাকাউন্ট তৈরি করা যায়নি।");
          return;
        }
        if (data.session) {
          router.push("/dashboard");
          router.refresh();
        } else {
          setInfoMsg(
            "অ্যাকাউন্ট তৈরি হয়েছে! আপনার ইমেইল ইনবক্সে ভেরিফিকেশন লিংক পাঠানো হলে তা কনফার্ম করে লগইন করুন।"
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f3ec] pb-12">
      {/* Muslim Bangla Curved Emerald Header */}
      <div className="islamic-pattern-bg rounded-b-[2rem] px-4 pt-9 pb-12 text-center text-white shadow-sm sm:px-5 sm:pt-10">
        <div className="mx-auto max-w-md">
          <p className="text-xs font-medium tracking-wide text-emerald-100/90">
            Rijalul-Fazr · JUST Islamic Knowledge Seekers&apos; Society
          </p>
          <h1 className="mt-1.5 text-3xl font-bold">রিজালুল-ফজর</h1>
          <p className="mt-2 text-sm text-emerald-50/90">
            প্রতিদিনের ৫ ওয়াক্ত নামাজের হিসাব নিজের অ্যাকাউন্টে নিরাপদে সংরক্ষণ করুন।
          </p>
        </div>
      </div>

      <main className="mx-auto -mt-6 max-w-md px-4">
        {!configured && <SetupBanner />}

        <div className="mb-card p-5 sm:p-6">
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

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1a241d]">
                পাসওয়ার্ড
              </label>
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
                  : "বিসমিল্লাহ, অ্যাকাউন্ট খুলুন"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link
              href="/"
              className="text-xs font-medium text-[#667068] hover:text-[#0e5b3a]"
            >
              ← মূল পাতায় ফিরে যান
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
