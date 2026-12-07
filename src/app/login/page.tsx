"use client";

import {
  FormEvent,
  MouseEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  UserRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isCapacitorNative } from "@/lib/capacitorClient";
import { invalidatePrefix } from "@/lib/clientCache";
import { SetupBanner } from "@/components/SetupBanner";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { Gender } from "@/types/amal";

function getLoginErrorMessage(error: {
  message?: string;
  name?: string;
  status?: number;
  code?: string;
}): string {
  const msg = (error.message || "").toLowerCase();
  const name = (error.name || "").toLowerCase();

  if (
    name.includes("fetch") ||
    error.status === 0 ||
    msg.includes("failed to fetch") ||
    msg.includes("network") ||
    msg.includes("load failed") ||
    msg.includes("timeout")
  ) {
    return "সার্ভারের সাথে সংযোগ করা যাচ্ছে না। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।";
  }

  if (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    msg.includes("rate limit") ||
    msg.includes("too many")
  ) {
    return "অনেকবার চেষ্টা করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।";
  }

  if (
    error.code === "email_not_confirmed" ||
    msg.includes("email not confirmed")
  ) {
    return "আপনার ইমেইল এখনো যাচাই করা হয়নি। ইনবক্সের যাচাইকরণ লিংকে ক্লিক করুন।";
  }

  if (typeof error.status === "number" && error.status >= 500) {
    return "সার্ভারে সাময়িক সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।";
  }

  if (
    error.code === "invalid_credentials" ||
    msg.includes("invalid login credentials") ||
    msg.includes("invalid_grant") ||
    (!error.code && !msg)
  ) {
    return "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।";
  }

  return `লগইন করা যায়নি (${error.message || error.code})। অনুগ্রহ করে আবার চেষ্টা করুন।`;
}

function getNextPath(): string {
  if (typeof window === "undefined") return "/dashboard";
  const next = new URLSearchParams(window.location.search).get("next");
  // Only allow same-origin absolute paths to prevent open redirects.
  return next && next.startsWith("/") && !next.startsWith("//")
    ? next
    : "/dashboard";
}

const LOGIN_EMAIL_DRAFT_KEY = "rf_login_email_draft";

function readEmailDraft(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(LOGIN_EMAIL_DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeEmailDraft(value: string): void {
  if (typeof window === "undefined") return;
  try {
    if (value) {
      window.sessionStorage.setItem(LOGIN_EMAIL_DRAFT_KEY, value);
    } else {
      window.sessionStorage.removeItem(LOGIN_EMAIL_DRAFT_KEY);
    }
  } catch {
    // Ignore storage quota / privacy-mode errors.
  }
}

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [gender, setGender] = useState<Gender>("male");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const fullNameRef = useRef<HTMLInputElement>(null);
  const toggleSnapshotRef = useRef<{
    email: string;
    password: string;
    selStart: number | null;
    selEnd: number | null;
  } | null>(null);

  const configured = isSupabaseConfigured();

  useEffect(() => {
    const draft = readEmailDraft();
    if (draft && emailRef.current && !emailRef.current.value) {
      emailRef.current.value = draft;
    }
    const err = new URLSearchParams(window.location.search).get("error");
    if (err !== "oauth") return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setErrorMsg(
        "Google লগইন সম্পন্ন হয়নি। আবার চেষ্টা করুন অথবা ইমেইল দিয়ে প্রবেশ করুন।"
      );
    });
    return () => {
      active = false;
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    const snap = toggleSnapshotRef.current;
    if (!snap) return;
    toggleSnapshotRef.current = null;

    if (emailRef.current && snap.email && emailRef.current.value !== snap.email) {
      emailRef.current.value = snap.email;
    }
    const passEl = passwordRef.current;
    if (passEl) {
      if (snap.password && passEl.value !== snap.password) {
        passEl.value = snap.password;
      }
      if (snap.selStart !== null && snap.selEnd !== null) {
        try {
          passEl.setSelectionRange(snap.selStart, snap.selEnd);
        } catch {
          // Some WebView input modes disallow setSelectionRange briefly on type switch.
        }
      }
    }
  }, [showPassword]);

  function handleTogglePassword() {
    const passEl = passwordRef.current;
    const emailEl = emailRef.current;
    toggleSnapshotRef.current = {
      email: emailEl?.value ?? "",
      password: passEl?.value ?? "",
      selStart: passEl?.selectionStart ?? null,
      selEnd: passEl?.selectionEnd ?? null,
    };
    setShowPassword((prev) => !prev);
  }

  function handleGoogleClick(e: MouseEvent<HTMLAnchorElement>) {
    setErrorMsg(null);
    setInfoMsg(null);

    if (!configured || googleLoading || loading) {
      e.preventDefault();
      if (!configured) {
        setErrorMsg("এই মুহূর্তে লগইন করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।");
      }
      return;
    }

    const nextPath = getNextPath();
    if (isCapacitorNative()) {
      const browserPlugin = window.Capacitor?.Plugins?.Browser;
      if (browserPlugin?.open) {
        e.preventDefault();
        setGoogleLoading(true);

        let finishedHandle: { remove: () => Promise<void> } | null = null;
        if (browserPlugin.addListener) {
          void Promise.resolve(
            browserPlugin.addListener("browserFinished", () => {
              setGoogleLoading(false);
              void finishedHandle?.remove();
            })
          ).then((h) => {
            finishedHandle = h;
          });
        }

        const authUrl = `${window.location.origin}/api/auth/google?mobile=1&next=${encodeURIComponent(nextPath)}`;
        void browserPlugin
          .open({ url: authUrl, toolbarColor: "#0e3f2d" })
          .catch(() => {
            setGoogleLoading(false);
            setErrorMsg("গুগল লগইন খোলা যায়নি। আবার চেষ্টা করুন।");
          });
        return;
      }
    }

    setGoogleLoading(true);
    e.currentTarget.href = `/api/auth/google?next=${encodeURIComponent(nextPath)}`;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading || googleLoading) return;
    if (!configured) {
      setErrorMsg("এই মুহূর্তে লগইন করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।");
      return;
    }

    setErrorMsg(null);
    setInfoMsg(null);

    const rawEmail = emailRef.current?.value ?? "";
    const rawPassword = passwordRef.current?.value ?? "";
    const rawFullName = fullNameRef.current?.value ?? "";
    const trimmedEmail = rawEmail.trim();
    if (trimmedEmail) {
      writeEmailDraft(trimmedEmail);
    }

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMsg("অনুগ্রহ করে সঠিক ইমেইল লিখুন।");
      return;
    }

    if (mode === "signup" && !rawFullName.trim()) {
      setErrorMsg("অনুগ্রহ করে আপনার নাম লিখুন।");
      return;
    }

    if (mode !== "reset" && rawPassword.length < 6) {
      setErrorMsg("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setErrorMsg("এই মুহূর্তে লগইন করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।");
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password: rawPassword,
        });
        if (error) {
          setErrorMsg(getLoginErrorMessage(error));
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
        writeEmailDraft("");
        invalidatePrefix("");
        window.location.replace(targetPath);
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(
          trimmedEmail,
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
          "ইমেইলে পাসওয়ার্ড সেট করার লিংক পাঠানো হয়েছে। লিংকটি খুলে নতুন পাসওয়ার্ড দিন।"
        );
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password: rawPassword,
          options: {
            data: {
              full_name: rawFullName.trim() || trimmedEmail.split("@")[0],
              gender,
            },
          },
        });
        if (error) {
          const msg = (error.message || "").toLowerCase();
          if (msg.includes("already") || msg.includes("registered")) {
            setErrorMsg(
              "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। উপরের ‘Google দিয়ে দ্রুত প্রবেশ করুন’ বাটনে চাপুন অথবা নিচ থেকে পাসওয়ার্ড সেট করুন।"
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
            "এই ইমেইলটি আগে থেকেই নিবন্ধিত। উপরের ‘Google দিয়ে দ্রুত প্রবেশ করুন’ বাটনে চাপুন অথবা পাসওয়ার্ড সেট করুন।"
          );
          return;
        }
        if (data.session) {
          writeEmailDraft("");
          invalidatePrefix("");
          window.location.replace("/dashboard");
        } else {
          setInfoMsg(
            "অ্যাকাউন্ট তৈরি হয়েছে। ইমেইলে পাঠানো যাচাইকরণ লিংকে ক্লিক করে অ্যাকাউন্ট নিশ্চিত করুন, এরপর লগইন করুন।"
          );
        }
      }
    } catch {
      setErrorMsg("সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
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
    <div className="rf-page rf-today-scope relative min-h-dvh bg-[var(--paper)] pb-12 text-[color:var(--ink)]">
      <div className="relative z-[1]">
        <header className="sticky top-0 z-20 border-b border-[color:var(--line)] bg-[var(--paper)]/90 px-4 backdrop-blur-md">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 py-3">
            <Link
              href="/"
              className="flex min-h-11 items-center gap-3"
              aria-label="মূল পাতায় ফিরে যান"
            >
              <Image
                src="/icons/icon-192.png"
                alt="রিজালুল-ফজর লোগো"
                width={38}
                height={38}
                priority
                className="rounded-xl border border-[color:var(--line-strong)] object-cover"
              />
              <span>
                <span className="block font-display text-base font-bold leading-tight text-[color:var(--ink)]">
                  রিজালুল-ফজর
                </span>
                <span className="block text-[12px] text-[color:var(--ink-muted)]">
                  JUST IKSS
                </span>
              </span>
            </Link>

            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle variant="nav" />
              <Link
                href="/"
                className="inline-flex min-h-10 items-center rounded-full border border-[color:var(--line-strong)] bg-[var(--surface)] px-4 py-1.5 text-sm font-semibold text-[color:var(--ink)] transition-colors hover:border-[var(--brand)]"
              >
                মূল পাতা
              </Link>
            </div>
          </div>
        </header>

        <main id="main-content" className="mx-auto max-w-5xl px-4">
          {!configured && (
            <div className="mt-4">
              <SetupBanner />
            </div>
          )}

          <div className="grid items-stretch gap-8 py-7 lg:grid-cols-12 lg:py-10">
            {/* Desktop Calm Editorial Left Column */}
            <aside className="hidden lg:col-span-5 lg:flex">
              <div className="flex w-full flex-col justify-between overflow-hidden rounded-[24px] border border-white/15 bg-gradient-to-br from-[#0e3f2d] via-[#17553e] to-[#236b50] p-6 text-white shadow-lg">
                <div>
                  <div className="overflow-hidden rounded-2xl border border-white/15">
                    <Image
                      src="/images/ikss/central-mosque-blue-hour.png"
                      alt="ভোরের আলোয় যবিপ্রবি কেন্দ্রীয় মসজিদ"
                      width={1448}
                      height={1086}
                      priority
                      sizes="420px"
                      className="aspect-[16/10] w-full object-cover"
                    />
                  </div>

                  <p className="mt-5 text-[11px] font-bold tracking-[0.06em] text-[#f2d08a]">
                    JUST IKSS · প্রতিদিনের মুহাসাবা
                  </p>
                  <h2 className="mt-1.5 font-display text-xl font-bold leading-snug text-white">
                    ছোট হলেও নিয়মিত আমলই আল্লাহর কাছে সবচেয়ে প্রিয়।
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/80">
                    ফজর থেকে এশা—প্রতিটি ওয়াক্ত, কুরআন, হাদীস ও সকাল-সন্ধ্যার দোয়ার
                    শান্ত ও নির্ভুল হিসাব রাখুন।
                  </p>
                </div>

                <ul className="mt-5 space-y-2 border-t border-white/15 pt-4 text-[13px] text-white/85">
                  <li>• যশোরের লাইভ ওয়াক্তের সময়সূচি</li>
                  <li>• ইন্টারনেট ছাড়াও আমল সংরক্ষণের সুবিধা</li>
                  <li>• নিজের হিসাব সম্পূর্ণ ব্যক্তিগত</li>
                </ul>
              </div>
            </aside>

            {/* Auth Form Card */}
            <div className="mx-auto flex w-full max-w-md flex-col justify-center lg:col-span-7 lg:max-w-lg">
              <div className="mb-5">
                <p className="inline-flex items-center gap-2 text-[12px] font-bold tracking-[0.06em] text-[color:var(--brand)]">
                  <span
                    className="h-0.5 w-5 rounded-full bg-[var(--brand)]"
                    aria-hidden="true"
                  />
                  <span>JUST IKSS · ব্যক্তিগত হিসাব</span>
                </p>
                <h1 className="mt-1.5 font-display text-2xl font-bold text-[color:var(--ink)] sm:text-3xl">
                  {mode === "signup"
                    ? "অ্যাকাউন্ট খুলুন"
                    : mode === "reset"
                      ? "পাসওয়ার্ড সেট করুন"
                      : "আসসালামু আলাইকুম"}
                </h1>
                <p className="mt-1.5 text-sm text-[color:var(--ink-muted)] sm:text-base">
                  আপনার নামাজ ও আমলের হিসাব ব্যক্তিগত অ্যাকাউন্টে সংরক্ষণ করুন।
                </p>
              </div>

              <section
                className="rounded-[24px] border border-[color:var(--line-strong)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6"
                aria-label="লগইন ও অ্যাকাউন্ট"
              >
                {/* Fast Google OAuth Sign-In */}
                <a
                  href="/api/auth/google"
                  onClick={handleGoogleClick}
                  aria-disabled={googleLoading || loading || !configured}
                  className={`inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-2xl border border-[color:var(--line-strong)] bg-[var(--paper)]/70 px-4 py-2.5 text-sm font-semibold text-[color:var(--ink)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--surface-quiet)] ${
                    googleLoading || loading || !configured
                      ? "pointer-events-none opacity-50"
                      : ""
                  }`}
                >
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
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
                    {googleLoading
                      ? "গুগল লগইনে সংযোগ হচ্ছে..."
                      : "Google দিয়ে দ্রুত প্রবেশ করুন"}
                  </span>
                </a>

                <div className="my-5 flex items-center gap-3 text-[13px] font-medium text-[color:var(--ink-muted)]">
                  <span className="h-px flex-1 bg-[var(--line-strong)]" />
                  <span>অথবা ইমেইল দিয়ে</span>
                  <span className="h-px flex-1 bg-[var(--line-strong)]" />
                </div>

                {/* Mode Switcher */}
                {mode !== "reset" && (
                  <div
                    className="mb-5 grid w-full grid-cols-2 rounded-2xl border border-[color:var(--line)] bg-[var(--surface-quiet)] p-1"
                    aria-label="অ্যাকাউন্ট মোড"
                  >
                    <button
                      type="button"
                      onClick={() => switchMode("login")}
                      aria-pressed={mode === "login"}
                      className={`min-h-10 rounded-xl text-sm font-semibold transition-all ${
                        mode === "login"
                          ? "bg-[var(--surface)] text-[color:var(--ink)] shadow-sm ring-1 ring-[var(--line-strong)]"
                          : "text-[color:var(--ink-muted)] hover:text-[color:var(--ink)]"
                      }`}
                    >
                      লগইন করুন
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode("signup")}
                      aria-pressed={mode === "signup"}
                      className={`min-h-10 rounded-xl text-sm font-semibold transition-all ${
                        mode === "signup"
                          ? "bg-[var(--surface)] text-[color:var(--ink)] shadow-sm ring-1 ring-[var(--line-strong)]"
                          : "text-[color:var(--ink-muted)] hover:text-[color:var(--ink)]"
                      }`}
                    >
                      নতুন অ্যাকাউন্ট
                    </button>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  {mode === "signup" && (
                    <>
                      <div>
                        <label
                          htmlFor="full-name"
                          className="mb-1.5 block text-sm font-medium text-[color:var(--ink)]"
                        >
                          আপনার নাম
                        </label>
                        <div className="relative">
                          <UserRound
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--ink-muted)]"
                            aria-hidden="true"
                          />
                          <input
                            ref={fullNameRef}
                            id="full-name"
                            type="text"
                            autoComplete="name"
                            required
                            defaultValue=""
                            placeholder="যেমন: আহসান হাবিব"
                            className="rf-input !rounded-2xl !border-[color:var(--line-strong)] !bg-[var(--paper)]/70 py-3 pl-10 pr-4 placeholder:!text-[color:var(--ink-muted)]/65 focus:!bg-[var(--surface)]"
                          />
                        </div>
                      </div>

                      <div>
                        <fieldset>
                          <legend className="mb-1.5 block text-sm font-medium text-[color:var(--ink)]">
                            লিঙ্গ
                          </legend>
                          <div className="grid grid-cols-2 gap-3">
                            {(
                              [
                                { value: "male", label: "পুরুষ" },
                                { value: "female", label: "মহিলা" },
                              ] as const
                            ).map((option) => (
                              <label key={option.value} className="control-option">
                                <input
                                  type="radio"
                                  name="gender"
                                  value={option.value}
                                  checked={gender === option.value}
                                  onChange={() => setGender(option.value)}
                                />
                                <span className="w-full justify-center">
                                  {option.label}
                                </span>
                              </label>
                            ))}
                          </div>
                        </fieldset>
                      </div>
                    </>
                  )}

                  <div>
                    <label
                      htmlFor="email"
                      className="mb-1.5 block text-sm font-medium text-[color:var(--ink)]"
                    >
                      ইমেইল
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--ink-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        ref={emailRef}
                        id="email"
                        type="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                        defaultValue=""
                        onInput={(e) => writeEmailDraft(e.currentTarget.value)}
                        onChange={(e) => writeEmailDraft(e.currentTarget.value)}
                        placeholder="name@example.com"
                        className="rf-input !rounded-2xl !border-[color:var(--line-strong)] !bg-[var(--paper)]/70 py-3 pl-10 pr-4 placeholder:!text-[color:var(--ink-muted)]/65 focus:!bg-[var(--surface)]"
                      />
                    </div>
                  </div>

                  {mode !== "reset" && (
                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <label
                          htmlFor="password"
                          className="block text-sm font-medium text-[color:var(--ink)]"
                        >
                          পাসওয়ার্ড
                        </label>
                        {mode === "login" && (
                          <button
                            type="button"
                            onClick={() => switchMode("reset")}
                            className="inline-flex min-h-9 items-center py-1 text-[13px] font-semibold text-[color:var(--brand)] hover:underline"
                          >
                            পাসওয়ার্ড ভুলে গেছেন / সেট করুন?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--ink-muted)]"
                          aria-hidden="true"
                        />
                        <input
                          ref={passwordRef}
                          id="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete={
                            mode === "signup"
                              ? "new-password"
                              : "current-password"
                          }
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          required
                          minLength={6}
                          defaultValue=""
                          placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                          className="rf-input !rounded-2xl !border-[color:var(--line-strong)] !bg-[var(--paper)]/70 py-3 pl-10 pr-11 placeholder:!text-[color:var(--ink-muted)]/65 focus:!bg-[var(--surface)]"
                        />
                        <button
                          type="button"
                          onPointerDown={(e) => e.preventDefault()}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={handleTogglePassword}
                          aria-label={
                            showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"
                          }
                          aria-pressed={showPassword}
                          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[color:var(--ink-muted)] hover:text-[color:var(--ink)]"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {mode === "reset" && (
                    <div className="notice notice-info border-accent-line bg-[var(--brand-tint)] text-sm leading-relaxed text-[color:var(--ink)]">
                      <p>
                        আগে Google দিয়ে লগইন করে থাকলে বা পাসওয়ার্ড ভুলে গেলে
                        আপনার ইমেইল দিন—আমরা পাসওয়ার্ড সেট করার লিংক পাঠিয়ে দেব।
                      </p>
                      <button
                        type="button"
                        onClick={() => switchMode("login")}
                        className="mt-2 font-semibold text-[color:var(--brand)] underline"
                      >
                        ← পাসওয়ার্ড দিয়ে লগইনে ফিরে যান
                      </button>
                    </div>
                  )}

                  {errorMsg && (
                    <p role="alert" className="notice notice-error">
                      {errorMsg}
                    </p>
                  )}

                  {infoMsg && (
                    <div
                      role="status"
                      className="notice notice-success flex items-start gap-2"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{infoMsg}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    aria-disabled={loading || googleLoading || !configured}
                    className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-5 py-3 text-base font-bold text-[color:var(--on-brand)] shadow-[var(--shadow-brand)] transition-opacity hover:opacity-95 ${
                      loading || googleLoading || !configured ? "opacity-50" : ""
                    }`}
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
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              </section>
            </div>
          </div>

          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pb-6 text-center text-sm text-[color:var(--ink-muted)]">
            <span>রিজালুল-ফজর · JUST Islamic Knowledge Seekers&apos; Society</span>
            <Link
              href="/privacy"
              className="font-semibold text-[color:var(--brand)] underline-offset-4 hover:underline"
            >
              গোপনীয়তা নীতি
            </Link>
          </p>
        </main>
      </div>
    </div>
  );
}
