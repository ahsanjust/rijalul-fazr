"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  CloudCheck,
  Home,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trophy,
  UserRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getCache, invalidatePrefix, setCache } from "@/lib/clientCache";
import { toBanglaNumber } from "@/lib/scoring";
import { PersonalAmalsAndBackup } from "@/components/me/PersonalAmalsAndBackup";
import { InstallAndGuideCard } from "@/components/InstallAppCard";
import { PasswordManagerCard } from "@/components/me/PasswordManagerCard";
import { AtmosphericHeader } from "@/components/AtmosphericHeader";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import type { ProfileLifetimeSummary } from "@/app/api/profile/route";
import type { Gender, UserProfile } from "@/types/amal";

const DEFAULT_GOAL = DEFAULT_CAMPAIGN_DAYS;

type ThemePreference = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "rf_theme";
const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "light", label: "লাইট" },
  { value: "dark", label: "ডার্ক" },
  { value: "system", label: "ফোন অনুযায়ী" },
];

const themeListeners = new Set<() => void>();

function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return preference;
}

function applyThemePreference(preference: ThemePreference): void {
  const resolved = resolveTheme(preference);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Private mode can throw; fall back to the phone setting.
  }
  return "system";
}

function getServerThemePreference(): ThemePreference {
  return "system";
}

function subscribeToTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  const onMediaChange = () => {
    if (readThemePreference() === "system") applyThemePreference("system");
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    applyThemePreference(readThemePreference());
    listener();
  };

  media.addEventListener("change", onMediaChange);
  window.addEventListener("storage", onStorage);

  return () => {
    themeListeners.delete(listener);
    media.removeEventListener("change", onMediaChange);
    window.removeEventListener("storage", onStorage);
  };
}

function setThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Ignore storage failures; the theme still applies for this session.
  }
  applyThemePreference(preference);
  for (const listener of themeListeners) listener();
}

type LoadedProfile = Pick<
  UserProfile,
  "id" | "full_name" | "gender" | "fajr_goal_days" | "role"
>;

interface ProfileApiResponse {
  profile: UserProfile;
  email: string;
  summary?: ProfileLifetimeSummary;
}

const EMPTY_SUMMARY: ProfileLifetimeSummary = {
  totalLoggedDays: 0,
  totalPoints: 0,
  totalFullDays: 0,
  totalFajrDays: 0,
  bestFajrStreak: 0,
};

const PROFILE_CACHE_KEY = "profile";

function toLoadedProfile(profile: UserProfile): LoadedProfile {
  return {
    id: profile.id ?? "local",
    full_name: profile.full_name ?? "",
    gender: profile.gender === "female" ? "female" : "male",
    fajr_goal_days: Number(profile.fajr_goal_days) || 40,
    role: profile.role === "admin" ? "admin" : "member",
  };
}

export function ProfileView() {
  const router = useRouter();
  const themePreference = useSyncExternalStore(
    subscribeToTheme,
    readThemePreference,
    getServerThemePreference
  );

  const [boot] = useState(
    () => getCache<ProfileApiResponse>(PROFILE_CACHE_KEY)?.data ?? null
  );

  const [loading, setLoading] = useState(!boot);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [email, setEmail] = useState(boot?.email ?? "");
  const [savedProfile, setSavedProfile] = useState<LoadedProfile | null>(() =>
    boot ? toLoadedProfile(boot.profile) : null
  );

  const [fullName, setFullName] = useState(
    () => boot?.profile.full_name ?? ""
  );
  const [gender, setGender] = useState<Gender>(() =>
    boot?.profile.gender === "female" ? "female" : "male"
  );
  const [goalDays, setGoalDays] = useState(
    () => Number(boot?.profile.fajr_goal_days) || 40
  );
  const [summary, setSummary] = useState<ProfileLifetimeSummary>(
    () => boot?.summary ?? EMPTY_SUMMARY
  );

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const fetchProfileData = useCallback(async () => {
    const response = await fetch("/api/profile", { cache: "no-store" });
    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.profile) {
      throw new Error(
        (data?.error as string | undefined) ?? "প্রোফাইল লোড করা যায়নি।"
      );
    }

    const profile = data.profile as UserProfile;
    const nextEmail = typeof data.email === "string" ? data.email : "";
    const nextSummary = (data.summary as ProfileLifetimeSummary | undefined) ?? EMPTY_SUMMARY;
    setSavedProfile(toLoadedProfile(profile));
    setEmail(nextEmail);
    setFullName(profile.full_name ?? "");
    setGender(profile.gender === "female" ? "female" : "male");
    setGoalDays(Number(profile.fajr_goal_days) || 40);
    setSummary(nextSummary);
    setCache(PROFILE_CACHE_KEY, { profile, email: nextEmail, summary: nextSummary });
  }, []);

  const loadProfile = useCallback(async () => {
    setLoadError(null);
    try {
      await fetchProfileData();
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "প্রোফাইল লোড করা যায়নি।"
      );
    } finally {
      setLoading(false);
    }
  }, [fetchProfileData]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const response = await fetch("/api/profile", { cache: "no-store" });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.profile) {
          throw new Error(
            (data?.error as string | undefined) ?? "প্রোফাইল লোড করা যায়নি।"
          );
        }
        if (!active) return;
        const profile = data.profile as UserProfile;
        const nextEmail = typeof data.email === "string" ? data.email : "";
        const nextSummary = (data.summary as ProfileLifetimeSummary | undefined) ?? EMPTY_SUMMARY;
        setSavedProfile(toLoadedProfile(profile));
        setEmail(nextEmail);
        setFullName(profile.full_name ?? "");
        setGender(profile.gender === "female" ? "female" : "male");
        setGoalDays(Number(profile.fajr_goal_days) || 40);
        setSummary(nextSummary);
        setCache(PROFILE_CACHE_KEY, { profile, email: nextEmail, summary: nextSummary });
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "প্রোফাইল লোড করা যায়নি।"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2600);
    return () => clearTimeout(timer);
  }, [saved]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaveError(null);
    setSaved(false);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setSaveError("নাম খালি রাখা যাবে না।");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: trimmedName,
          gender,
          fajr_goal_days: goalDays,
        }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.profile) {
        throw new Error(
          (data?.error as string | undefined) ?? "সংরক্ষণ করা যায়নি।"
        );
      }

      const profile = data.profile as UserProfile;
      setSavedProfile(toLoadedProfile(profile));
      setFullName(profile.full_name ?? trimmedName);
      setGoalDays(Number(profile.fajr_goal_days) || goalDays);
      setCache(PROFILE_CACHE_KEY, { profile, email, summary });
      setSaved(true);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "সংরক্ষণ করা যায়নি।"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      // Never let one account's cached data reach the next session.
      invalidatePrefix("");
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  const emailPrefix = email.includes("@") ? email.split("@")[0] : email;
  const displayName =
    savedProfile?.full_name.trim() || emailPrefix || "নামাজি বান্দা";
  const genderLabel = (savedProfile?.gender ?? gender) === "female" ? "মহিলা" : "পুরুষ";
  const dirty =
    fullName.trim() !== (savedProfile?.full_name ?? "").trim() ||
    gender !== savedProfile?.gender ||
    goalDays !== savedProfile?.fajr_goal_days;

  return (
    <div className="px-3 pt-4 pb-10 sm:px-4">

      {loading ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-3xl bg-[#e7e3d6]" />
          <div className="h-56 animate-pulse rounded-2xl bg-white/70" />
        </div>
      ) : loadError ? (
        <div className="mb-card p-5 text-center">
          <p className="text-sm font-semibold text-[#1a241d]">
            প্রোফাইল লোড করা যায়নি
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#667068]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadProfile();
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0e5b3a] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0b492e]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            আবার চেষ্টা করুন
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Atmospheric Profile Banner */}
          <AtmosphericHeader
            as="section"
            imageSrc="/images/ikss/central-mosque-blue-hour.png"
            imageAlt="যবিপ্রবি কেন্দ্রীয় মসজিদ"
            className="rounded-3xl p-5 sm:p-6"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-amber-200/95">
                রিজালুল-ফজর · আমলের মুহাসাবা ও প্রোফাইল
              </p>
              <Link
                href="/"
                title="মূল পাতায় যান"
                className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-50 backdrop-blur-md transition-colors hover:bg-white/22 lg:hidden"
              >
                <Home className="h-3 w-3" />
                মূল পাতা
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 backdrop-blur-md">
                <UserRound className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-bold">{displayName}</h2>
                  <span className="rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-50 backdrop-blur-md">
                    {genderLabel}
                  </span>
                </div>
                <p className="mt-1 truncate text-sm text-emerald-50/85">
                  {email || "ইমেইল নেই"}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/20 bg-white/12 px-3 py-2.5 backdrop-blur-md">
                <p className="text-[11px] text-emerald-50/85">মোট হিসাবের দিন</p>
                <p className="mt-0.5 text-sm font-bold">
                  {toBanglaNumber(summary.totalLoggedDays)} দিন
                </p>
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/12 px-3 py-2.5 backdrop-blur-md">
                <p className="text-[11px] text-emerald-50/85">সর্বমোট পয়েন্ট</p>
                <p className="mt-0.5 text-sm font-bold">
                  {toBanglaNumber(summary.totalPoints)} পয়েন্ট
                </p>
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/12 px-3 py-2.5 backdrop-blur-md">
                <p className="text-[11px] text-emerald-50/85">সর্বোচ্চ ফজর</p>
                <p className="mt-0.5 text-sm font-bold">
                  টানা {toBanglaNumber(summary.bestFajrStreak)} দিন
                </p>
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/12 px-3 py-2.5 backdrop-blur-md">
                <p className="text-[11px] text-emerald-50/85">
                  ফজর ক্যাম্পেইন লক্ষ্য
                </p>
                <p className="mt-0.5 text-sm font-bold">
                  {toBanglaNumber(savedProfile?.fajr_goal_days ?? goalDays)} দিন
                </p>
              </div>
            </div>
          </AtmosphericHeader>

          {/* Campaign Milestones & Badges */}
          <section className="mb-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#c59b27]">
                  <Trophy className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#1a241d]">
                    অর্জন ও মাইলফলক
                  </h2>
                  <p className="text-[11px] text-[#667068]">
                    রিজালুল-ফজর ক্যাম্পেইনের ধারাবাহিকতার ব্যাজ
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-bold text-[#0e5b3a]">
                ৫/৫ পূর্ণ দিন: {toBanglaNumber(summary.totalFullDays)} বার
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {[
                {
                  id: "start",
                  title: "প্রথম ধাপ",
                  reqLabel: "১+ দিন হিসাব",
                  unlocked: summary.totalLoggedDays >= 1,
                },
                {
                  id: "full_day",
                  title: "পূর্ণ ৫ ওয়াক্ত",
                  reqLabel: "১+ দিন (৫/৫)",
                  unlocked: summary.totalFullDays >= 1,
                },
                {
                  id: "fajr_3",
                  title: "৩ দিন ফজর",
                  reqLabel: "টানা ৩ দিন",
                  unlocked: summary.bestFajrStreak >= 3,
                },
                {
                  id: "fajr_7",
                  title: "৭ দিন ফজর",
                  reqLabel: "টানা ৭ দিন",
                  unlocked: summary.bestFajrStreak >= 7,
                },
                {
                  id: "fajr_14",
                  title: "১৪ দিন ফজর",
                  reqLabel: "টানা ১৪ দিন",
                  unlocked: summary.bestFajrStreak >= 14,
                },
                {
                  id: "fajr_campaign",
                  title: "রিজালুল-ফজর",
                  reqLabel: `টানা ${toBanglaNumber(savedProfile?.fajr_goal_days ?? DEFAULT_GOAL)} দিন`,
                  unlocked:
                    summary.bestFajrStreak >=
                    (savedProfile?.fajr_goal_days ?? DEFAULT_GOAL),
                },
              ].map((badge) => (
                <div
                  key={badge.id}
                  className={`rounded-2xl border px-3 py-2.5 transition-colors ${
                    badge.unlocked
                      ? "border-[#bfe0cc] bg-[#f4faf6]"
                      : "border-[#ebe6da] bg-[#faf8f3] opacity-75"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                        badge.unlocked
                          ? "bg-[#0e5b3a] text-white"
                          : "bg-[#ebe6da] text-[#667068]"
                      }`}
                    >
                      {badge.unlocked ? (
                        <Award className="h-4 w-4" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span
                      className={`text-[10px] font-bold ${
                        badge.unlocked ? "text-[#0e5b3a]" : "text-[#667068]"
                      }`}
                    >
                      {badge.unlocked ? "অর্জিত ✓" : "লক"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-[#1a241d]">
                    {badge.title}
                  </p>
                  <p className="text-[10px] text-[#667068]">{badge.reqLabel}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Admin shortcut */}
          {savedProfile?.role === "admin" && (
            <Link
              href="/admin"
              className="islamic-pattern-bg gpu-layer flex min-h-[64px] items-center justify-between gap-3 rounded-3xl p-4 text-white shadow-sm transition-transform active:scale-[0.99]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/15">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold">
                    অ্যাডমিন ড্যাশবোর্ড খুলুন →
                  </span>
                  <span className="mt-0.5 block text-[11px] text-emerald-50/85">
                    সব সদস্যের অগ্রগতি ও পরিসংখ্যান দেখুন
                  </span>
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-emerald-50/90" />
            </Link>
          )}

          <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
            <div className="space-y-4">
              {/* My Info */}
              <section className="mb-card p-5">
            <h2 className="text-sm font-bold text-[#1a241d]">আমার তথ্য</h2>
            <p className="mt-1 text-xs text-[#667068]">
              নাম, লিঙ্গ ও ফজর লক্ষ্য এক জায়গা থেকেই ঠিক করে নিন।
            </p>

            <form onSubmit={handleSave} className="mt-4 space-y-5">
              <div>
                <label
                  htmlFor="full-name"
                  className="mb-1.5 block text-xs font-semibold text-[#1a241d]"
                >
                  নাম
                </label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#667068]" />
                  <input
                    id="full-name"
                    type="text"
                    value={fullName}
                    onChange={(event) => {
                      setFullName(event.target.value);
                      setSaved(false);
                    }}
                    maxLength={80}
                    placeholder="যেমন: আহসান হাবিব"
                    className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-[#0e5b3a] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="block text-xs font-semibold text-[#1a241d]">
                    লিঙ্গ
                  </span>
                  {savedProfile?.gender_locked ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      <Lock className="h-2.5 w-2.5" />
                      পরিবর্তন লকড
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium text-[#667068]">
                      সর্বোচ্চ ১ বার পরিবর্তনযোগ্য
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { value: "male" as Gender, label: "পুরুষ" },
                      { value: "female" as Gender, label: "মহিলা" },
                    ] as const
                  ).map((option) => {
                    const isLocked = Boolean(savedProfile?.gender_locked);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={isLocked}
                        onClick={() => {
                          if (isLocked) return;
                          setGender(option.value);
                          setSaved(false);
                        }}
                        className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                          isLocked
                            ? "cursor-not-allowed opacity-70"
                            : "active:scale-[0.98]"
                        } ${
                          gender === option.value
                            ? "border-[#0e5b3a] bg-[#e7f3ec] text-[#0e5b3a]"
                            : "border-[#e8e3d7] bg-[#faf8f3] text-[#667068]"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[#667068]">
                  {savedProfile?.gender_locked
                    ? "লিঙ্গ একবার পরিবর্তনের পর স্থায়ীভাবে লক করা হয়েছে। প্রয়োজনে অ্যাডমিনের সাথে যোগাযোগ করুন।"
                    : gender !== savedProfile?.gender
                      ? "সতর্কতা: সংরক্ষণ করলে লিঙ্গ স্থায়ীভাবে লক হয়ে যাবে এবং পরবর্তীতে আর পরিবর্তন করা যাবে না।"
                      : "পুরুষ নির্বাচনে প্রতিটি ওয়াক্তে জামাতে আদায়ের ঘর দেখাবে; মহিলা নির্বাচনে ওজর অপশন পাওয়া যাবে।"}
                </p>
              </div>

              <div className="rounded-xl border border-[#bfe0cc] bg-[#f4faf6] px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1a241d]">
                    বর্তমান ফজর ক্যাম্পেইন লক্ষ্য
                  </span>
                  <span className="rounded-full bg-[#0e5b3a] px-2.5 py-0.5 text-[11px] font-bold text-white">
                    {toBanglaNumber(savedProfile?.fajr_goal_days ?? goalDays)} দিন
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#667068]">
                  ক্যাম্পেইনের সময়কাল অ্যাডমিন প্যানেল থেকে নির্ধারিত ও ঘোষিত হয়।
                </p>
              </div>

              {saveError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {saveError}
                </p>
              )}

              <button
                type="submit"
                disabled={saving || !dirty}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold shadow-sm transition-colors active:scale-[0.98] ${
                  saved
                    ? "bg-[#e7f3ec] text-[#0e5b3a]"
                    : "bg-[#0e5b3a] text-white hover:bg-[#0b492e]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    সংরক্ষণ হচ্ছে...
                  </>
                ) : saved ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    সংরক্ষিত ✓
                  </>
                ) : (
                  "সংরক্ষণ করুন"
                )}
              </button>
            </form>
          </section>

              {/* Password Setup / Change (supports Google users adding password login) */}
              <PasswordManagerCard />
            </div>

            <div className="space-y-4">
              {/* Personal Custom Amals & Backup */}
              <PersonalAmalsAndBackup userId={savedProfile?.id ?? "local"} />

              {/* Campaign Guide & PWA Install */}
              <InstallAndGuideCard />

              {/* Appearance */}
              <section className="mb-card p-5">
                <h2 className="text-sm font-bold text-[#1a241d]">চেহারা</h2>
                <p className="mt-1 text-xs text-[#667068]">
                  লাইট, ডার্ক অথবা ফোনের সেটিং অনুযায়ী থিম বেছে নিন।
                </p>
                <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2">
                  {THEME_OPTIONS.map((option) => {
                    const active = themePreference === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setThemePreference(option.value)}
                        className={`min-h-[42px] rounded-xl border px-1 py-2 text-[11px] font-semibold transition-colors active:scale-[0.98] sm:text-xs ${
                          active
                            ? "border-[#0e5b3a] bg-[#e7f3ec] text-[#0e5b3a]"
                            : "border-[#e8e3d7] bg-[#faf8f3] text-[#667068]"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Account */}
              <section className="mb-card p-5">
                <h2 className="text-sm font-bold text-[#1a241d]">অ্যাকাউন্ট</h2>

                <div className="mt-3 flex items-start gap-3 rounded-2xl border border-[#d8ebdf] bg-[#e7f3ec] p-3.5">
                  <CloudCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#0e5b3a]"
                    strokeWidth={1.9}
                  />
                  <p className="text-[11px] leading-relaxed text-[#1a241d]">
                    আপনার সব নামাজ ও আমলের হিসাব আপনার অ্যাকাউন্টে নিরাপদে সংরক্ষিত
                    থাকে। যেকোনো ডিভাইস থেকে লগইন করলেই সেগুলো ফিরে পাবেন।
                  </p>
                </div>

                <Link
                  href="/"
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#bfe0cc] bg-[#f4faf6] py-3 text-sm font-semibold text-[#0e5b3a] transition-colors hover:bg-[#e7f3ec] active:scale-[0.98]"
                >
                  <Home className="h-4 w-4" />
                  মূল পাতায় (হোম পেজ) ফিরে যান
                </Link>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={loggingOut}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 py-3 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  {loggingOut ? "লগআউট হচ্ছে..." : "লগআউট করুন"}
                </button>
              </section>
            </div>
          </div>
          {/* Attribution */}
          <footer className="pt-1 pb-2 text-center text-[11px] text-[#667068]">
            <p className="font-medium text-[#1a241d]">
              রিজালুল-ফজর · JUST Islamic Knowledge Seekers&apos; Society (JUST
              IKSS)
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/"
                className="font-semibold text-[#0e5b3a] hover:underline"
              >
                মূল পাতা (হোম পেজ) →
              </Link>
              <span aria-hidden="true" className="text-[#d6d0c4]">
                ·
              </span>
              <a
                href="https://www.facebook.com/JUST.IKSS"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0e5b3a] hover:underline"
              >
                JUST IKSS অফিসিয়াল ফেসবুক পেজ →
              </a>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
}
