"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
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
  UserRound,
  WifiOff,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getCache, invalidatePrefix, setCache } from "@/lib/clientCache";
import {
  clearOfflineDailySnapshots,
  readOfflineDailySnapshot,
  readOfflineProfileSnapshot,
  saveOfflineProfileSnapshot,
} from "@/lib/offlineSnapshot";
import { toBanglaNumber } from "@/lib/scoring";
import { PersonalAmalsAndBackup } from "@/components/me/PersonalAmalsAndBackup";
import { ReminderSettingsCard } from "@/components/me/ReminderSettingsCard";
import { InstallAndGuideCard } from "@/components/InstallAppCard";
import { PasswordManagerCard } from "@/components/me/PasswordManagerCard";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import type { ProfileLifetimeSummary } from "@/app/api/profile/route";
import type { Gender, UserProfile } from "@/types/amal";

const DEFAULT_GOAL = DEFAULT_CAMPAIGN_DAYS;

type ThemePreference = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "rf_theme";
const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "light", label: "লাইট" },
  { value: "dark", label: "ডার্ক" },
  { value: "system", label: "সিস্টেম" },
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
  "id" | "full_name" | "gender" | "gender_locked" | "fajr_goal_days" | "role"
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
    gender_locked: Boolean(profile.gender_locked),
    fajr_goal_days: Number(profile.fajr_goal_days) || DEFAULT_GOAL,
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
  const [isOfflineMode, setIsOfflineMode] = useState(false);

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
    () => Number(boot?.profile.fajr_goal_days) || DEFAULT_GOAL
  );
  const [summary, setSummary] = useState<ProfileLifetimeSummary>(
    () => boot?.summary ?? EMPTY_SUMMARY
  );

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const hasProfileDataRef = useRef(Boolean(boot));
  const aliveRef = useRef(true);

  const applyProfileState = useCallback(
    (
      profile: UserProfile,
      nextEmail: string,
      nextSummary: ProfileLifetimeSummary
    ) => {
      hasProfileDataRef.current = true;
      setSavedProfile(toLoadedProfile(profile));
      setEmail(nextEmail);
      setFullName(profile.full_name ?? "");
      setGender(profile.gender === "female" ? "female" : "male");
      setGoalDays(Number(profile.fajr_goal_days) || DEFAULT_GOAL);
      setSummary(nextSummary);
      setLoadError(null);
      setLoading(false);
    },
    []
  );

  const hydrateFromOfflineStorage = useCallback((): boolean => {
    const profileSnap = readOfflineProfileSnapshot();
    if (profileSnap) {
      applyProfileState(
        profileSnap.profile,
        profileSnap.email,
        profileSnap.summary
      );
      return true;
    }

    // Even if the user never opened "আমি" while online, reuse the Today tab's
    // saved user metadata so the Me tab still opens cleanly offline.
    const dailySnap = readOfflineDailySnapshot();
    if (dailySnap && (dailySnap.userId || dailySnap.userName)) {
      const minimalProfile: UserProfile = {
        id: dailySnap.userId || "local",
        full_name: dailySnap.userName,
        gender: dailySnap.gender,
        gender_locked: false,
        fajr_goal_days: dailySnap.fajrGoalDays || DEFAULT_GOAL,
        role: "member",
        created_at: "",
        updated_at: "",
      };
      applyProfileState(minimalProfile, "", EMPTY_SUMMARY);
      return true;
    }

    return false;
  }, [applyProfileState]);

  const fetchProfileData = useCallback(async () => {
    const response = await fetch("/api/profile", { cache: "no-store" });
    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.profile) {
      throw new Error(
        (data?.error as string | undefined) ?? "প্রোফাইল লোড করা যায়নি।"
      );
    }

    if (!aliveRef.current) return;

    const profile = data.profile as UserProfile;
    const nextEmail = typeof data.email === "string" ? data.email : "";
    const nextSummary =
      (data.summary as ProfileLifetimeSummary | undefined) ?? EMPTY_SUMMARY;
    applyProfileState(profile, nextEmail, nextSummary);
    setIsOfflineMode(false);
    setCache(PROFILE_CACHE_KEY, {
      profile,
      email: nextEmail,
      summary: nextSummary,
    });
    saveOfflineProfileSnapshot({
      profile,
      email: nextEmail,
      summary: nextSummary,
    });
  }, [applyProfileState]);

  const loadProfile = useCallback(async () => {
    setLoadError(null);
    try {
      await fetchProfileData();
    } catch (error) {
      if (!aliveRef.current) return;
      const hasFallback =
        hasProfileDataRef.current || hydrateFromOfflineStorage();
      if (hasFallback) {
        setIsOfflineMode(true);
        setLoadError(null);
      } else {
        const offlineNow =
          typeof navigator !== "undefined" && navigator.onLine === false;
        setIsOfflineMode(offlineNow);
        setLoadError(
          offlineNow || error instanceof TypeError
            ? "ইন্টারনেট সংযোগ নেই। প্রথমবার প্রোফাইল লোড করতে অনলাইনে এসে আবার চেষ্টা করুন।"
            : error instanceof Error
              ? error.message
              : "প্রোফাইল লোড করা যায়নি।"
        );
      }
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, [fetchProfileData, hydrateFromOfflineStorage]);

  useEffect(() => {
    aliveRef.current = true;

    queueMicrotask(() => {
      if (!aliveRef.current) return;
      const offlineNow =
        typeof navigator !== "undefined" && navigator.onLine === false;

      if (!hasProfileDataRef.current) {
        hydrateFromOfflineStorage();
      }

      if (offlineNow) {
        setIsOfflineMode(true);
        if (hasProfileDataRef.current) {
          setLoading(false);
        } else {
          setLoadError(
            "ইন্টারনেট সংযোগ নেই। প্রথমবার প্রোফাইল লোড করতে অনলাইনে এসে আবার চেষ্টা করুন।"
          );
          setLoading(false);
        }
      } else {
        void loadProfile();
      }
    });

    const handleOnline = () => {
      if (aliveRef.current) void loadProfile();
    };
    const handleOffline = () => {
      if (aliveRef.current) setIsOfflineMode(true);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      aliveRef.current = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [hydrateFromOfflineStorage, loadProfile]);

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

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOfflineMode(true);
      setSaveError(
        "ইন্টারনেট সংযোগ নেই। অনলাইনে এসে পরিবর্তন সংরক্ষণ করুন।"
      );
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
      setIsOfflineMode(false);
      setCache(PROFILE_CACHE_KEY, { profile, email, summary });
      saveOfflineProfileSnapshot({ profile, email, summary });
      setSaved(true);
    } catch (error) {
      setSaveError(
        error instanceof TypeError
          ? "ইন্টারনেট না থাকায় পরিবর্তন সংরক্ষণ করা যায়নি।"
          : error instanceof Error
            ? error.message
            : "সংরক্ষণ করা যায়নি।"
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
      clearOfflineDailySnapshots();
    } finally {
      // Best-effort: drop cached authenticated HTML so this device cannot
      // cold-launch the previous user's dashboard offline.
      try {
        navigator.serviceWorker?.controller?.postMessage({
          type: "CLEAR_USER_CACHE",
        });
      } catch {
        // Messaging the service worker must never block logout.
      }
      try {
        await window.caches?.delete("rf-pages-v1");
      } catch {
        // Cache storage is unavailable in some browsers.
      }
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
    <div className="px-4 pt-6 pb-12 sm:px-8">
      {loading ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse border-b border-border" />
          <div className="h-56 animate-pulse border-t border-border" />
        </div>
      ) : loadError ? (
        <div className="space-y-6">
          <header className="page-header border-b border-border pb-5">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-rule" aria-hidden="true" />
                <span>আমার অ্যাকাউন্ট</span>
              </p>
              <h1 className="page-title">প্রোফাইল</h1>
            </div>
          </header>

          <div className="notice notice-warning flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-text">
                অ্যাকাউন্ট তথ্য লোড করা যায়নি
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {loadError}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadProfile();
              }}
              className="button button-primary shrink-0"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              আবার চেষ্টা করুন
            </button>
          </div>

          <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
            <div className="space-y-4">
              <section className="surface p-5 sm:p-6">
                <h2 className="section-title">থিম</h2>
                <p className="mt-1 text-sm text-muted">
                  লাইট, ডার্ক অথবা ফোনের সেটিং অনুযায়ী থিম বেছে নিন।
                </p>
                <div className="segmented-rail mt-4 grid w-full grid-cols-3">
                  {THEME_OPTIONS.map((option) => {
                    const active = themePreference === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setThemePreference(option.value)}
                        className="segmented-tab"
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              <InstallAndGuideCard />
            </div>

            <div className="space-y-4">
              <PersonalAmalsAndBackup userId="local" />

              <section className="surface p-5 sm:p-6">
                <h2 className="section-title">নেভিগেশন</h2>
                <Link href="/" className="button button-secondary mt-3 w-full">
                  <Home className="h-4 w-4" aria-hidden="true" />
                  হোমপেজে ফিরে যান
                </Link>
              </section>
            </div>
          </div>

          <footer className="border-t border-border pt-5 pb-2 text-center text-[13px] text-muted">
            <p className="font-medium text-text">
              রিজালুল-ফজর · JUST Islamic Knowledge Seekers&apos; Society (JUST IKSS)
            </p>
          </footer>
        </div>
      ) : (
        <div className="space-y-8">
          <header className="page-header border-b border-border pb-6">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-rule" aria-hidden="true" />
                <span>আমার অ্যাকাউন্ট · {genderLabel}</span>
              </p>
              <h1 className="page-title">{displayName}</h1>
              <p className="page-description">
                {email || (isOfflineMode ? "অফলাইন মোড" : "ইমেইল নেই")}
              </p>
            </div>
          </header>

          {isOfflineMode && (
            <div
              role="status"
              className="notice notice-warning flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <WifiOff
                  className="h-4 w-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <p className="text-sm text-text">
                  অফলাইন মোডে আছেন — সর্বশেষ সংরক্ষিত প্রোফাইল দেখানো হচ্ছে। তথ্য
                  পরিবর্তন করতে ইন্টারনেট প্রয়োজন।
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadProfile()}
                className="action-pill shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                রিফ্রেশ করুন
              </button>
            </div>
          )}

          <section className="border-b border-border pb-8" aria-label="লাইফটাইম সারসংক্ষেপ">
            <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              {[
                ["হিসাবের দিন", `${toBanglaNumber(summary.totalLoggedDays)} দিন`],
                ["মোট পয়েন্ট", `${toBanglaNumber(summary.totalPoints)} পয়েন্ট`],
                ["সর্বোচ্চ ফজর ধারাবাহিকতা", `টানা ${toBanglaNumber(summary.bestFajrStreak)} দিন`],
                ["ফজর লক্ষ্য", `${toBanglaNumber(savedProfile?.fajr_goal_days ?? goalDays)} দিন`],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[13px] font-medium text-text-3">{label}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums text-text">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Campaign Milestones & Badges */}
          <section className="border-b border-border pb-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="eyebrow">
                  <span className="eyebrow-rule" aria-hidden="true" />
                  <span>ক্যাম্পেইন ধারাবাহিকতা</span>
                </p>
                <h2 className="section-title">অর্জন ও মাইলফলক</h2>
              </div>
              <span className="font-mono text-[13px] tabular-nums text-accent">
                ৫/৫ পূর্ণ দিন: {toBanglaNumber(summary.totalFullDays)} বার
              </span>
            </div>

            <div className="mt-5 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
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
                  data-expanded={badge.unlocked ? "true" : "false"}
                  className={`hairline-item flex items-center justify-between gap-3 px-3 py-3.5 ${
                    badge.unlocked ? "text-text" : "text-muted opacity-65"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                        badge.unlocked
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-border text-text-3"
                      }`}
                    >
                      {badge.unlocked ? (
                        <Award className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-text">
                        {badge.title}
                      </p>
                      <p className="text-[12px] text-text-3">{badge.reqLabel}</p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[12px] ${
                      badge.unlocked ? "font-semibold text-accent" : "text-text-3"
                    }`}
                  >
                    {badge.unlocked ? "অর্জিত" : "বাকি"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Admin shortcut */}
          {savedProfile?.role === "admin" && (
            <Link
              href="/admin"
              className="milestone-callout flex w-full items-center justify-between gap-3 text-left transition-opacity hover:opacity-90"
            >
              <span className="flex min-w-0 items-center gap-3">
                <ShieldCheck className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-text">
                    অ্যাডমিন ড্যাশবোর্ড খুলুন
                  </span>
                  <span className="mt-0.5 block text-[13px] text-muted">
                    সব সদস্যের অগ্রগতি ও পরিসংখ্যান দেখুন
                  </span>
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            </Link>
          )}

          <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
            <div className="space-y-4">
              {/* My Info */}
              <section className="surface p-5 sm:p-6">
                <h2 className="section-title">আমার তথ্য</h2>
                <p className="mt-1 text-sm text-muted">
                  নাম, লিঙ্গ ও ফজর লক্ষ্য এক জায়গা থেকেই ঠিক করে নিন।
                </p>

                <form onSubmit={handleSave} className="mt-4 space-y-5">
                  <div>
                    <label
                      htmlFor="full-name"
                      className="mb-1.5 block text-sm font-medium text-text"
                    >
                      নাম
                    </label>
                    <div className="relative">
                      <UserRound
                        className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted"
                        aria-hidden="true"
                      />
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
                        className="rf-input py-2.5 pl-10 pr-4"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="block text-sm font-medium text-text">
                        লিঙ্গ
                      </span>
                      {savedProfile?.gender_locked ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning-bg px-2.5 py-0.5 text-[12px] font-semibold text-warning">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          পরিবর্তন লক করা
                        </span>
                      ) : (
                        <span className="text-[12px] font-medium text-muted">
                          একবারই পরিবর্তন করা যাবে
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
                            className={`min-h-11 rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                              isLocked
                                ? "cursor-not-allowed opacity-70"
                                : "active:scale-[0.98]"
                            } ${
                              gender === option.value
                                ? "border-accent bg-accent-soft text-accent"
                                : "border-border bg-surface-2 text-muted hover:text-text"
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-[13px] leading-relaxed text-muted">
                      {savedProfile?.gender_locked
                        ? "লিঙ্গ একবার পরিবর্তনের পর স্থায়ীভাবে লক করা হয়েছে। প্রয়োজনে অ্যাডমিনের সাথে যোগাযোগ করুন।"
                        : gender !== savedProfile?.gender
                          ? "সতর্কতা: সংরক্ষণ করলে লিঙ্গ স্থায়ীভাবে লক হয়ে যাবে এবং পরবর্তীতে আর পরিবর্তন করা যাবে না।"
                          : "‘পুরুষ’ নির্বাচন করলে প্রতিটি ওয়াক্তে জামাতে আদায়ের অপশন দেখাবে; ‘মহিলা’ নির্বাচন করলে ওজর অপশন পাওয়া যাবে।"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-accent-line bg-accent-soft px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-text">
                        বর্তমান ফজর ক্যাম্পেইন লক্ষ্য
                      </span>
                      <span className="rounded-full bg-accent px-3 py-0.5 text-[13px] font-semibold tabular-nums text-accent-ink">
                        {toBanglaNumber(savedProfile?.fajr_goal_days ?? goalDays)} দিন
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-muted">
                      ক্যাম্পেইনের সময়কাল অ্যাডমিন প্যানেল থেকে নির্ধারিত ও ঘোষিত হয়।
                    </p>
                  </div>

                  {saveError && (
                    <p role="alert" className="notice notice-error">
                      {saveError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={saving || !dirty}
                    className={`button w-full ${
                      saved ? "button-secondary text-accent" : "button-primary"
                    }`}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        সংরক্ষণ হচ্ছে...
                      </>
                    ) : saved ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        সংরক্ষিত ✓
                      </>
                    ) : (
                      "সংরক্ষণ করুন"
                    )}
                  </button>
                </form>
              </section>

              {/* Password Setup / Change */}
              <PasswordManagerCard />
            </div>

            <div className="space-y-4">
              {/* Prayer & Sleep Reminders */}
              <ReminderSettingsCard />

              {/* Personal Custom Amals & Backup */}
              <PersonalAmalsAndBackup userId={savedProfile?.id ?? "local"} />

              {/* Campaign Guide & PWA Install */}
              <InstallAndGuideCard />

              {/* Appearance */}
              <section className="surface p-5 sm:p-6">
                <h2 className="section-title">থিম</h2>
                <p className="mt-1 text-sm text-muted">
                  লাইট, ডার্ক অথবা ফোনের সেটিং অনুযায়ী থিম বেছে নিন।
                </p>
                <div className="segmented-rail mt-4 grid w-full grid-cols-3">
                  {THEME_OPTIONS.map((option) => {
                    const active = themePreference === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setThemePreference(option.value)}
                        className="segmented-tab"
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Account */}
              <section className="surface p-5 sm:p-6">
                <h2 className="section-title">অ্যাকাউন্ট</h2>

                <div className="mt-3 flex items-start gap-3 rounded-xl border border-accent-line bg-accent-soft p-3.5">
                  <CloudCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <p className="text-[13px] leading-relaxed text-text">
                    আপনার সব নামাজ ও আমলের হিসাব আপনার অ্যাকাউন্টে নিরাপদে সংরক্ষিত
                    থাকে। যেকোনো ডিভাইস থেকে লগইন করলেই সেগুলো ফিরে পাবেন।
                  </p>
                </div>

                <Link
                  href="/"
                  className="button button-secondary mt-4 w-full"
                >
                  <Home className="h-4 w-4" aria-hidden="true" />
                  হোমপেজে ফিরে যান
                </Link>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={loggingOut}
                  className="button button-danger mt-2.5 w-full"
                >
                  {loggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  )}
                  {loggingOut ? "লগআউট হচ্ছে..." : "লগআউট করুন"}
                </button>
              </section>
            </div>
          </div>

          {/* Attribution */}
          <footer className="border-t border-border pt-5 pb-2 text-center text-[13px] text-muted">
            <p className="font-medium text-text">
              রিজালুল-ফজর · JUST Islamic Knowledge Seekers&apos; Society (JUST IKSS)
            </p>
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3">
              <Link href="/" className="font-semibold text-accent hover:underline">
                হোমপেজ →
              </Link>
              <span aria-hidden="true" className="text-border-strong">
                ·
              </span>
              <a
                href="https://www.facebook.com/JUST.IKSS"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline"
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
