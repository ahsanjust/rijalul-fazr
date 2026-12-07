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
  Flame,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Palette,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Sunrise,
  Trophy,
  UserRound,
  WifiOff,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getCache, invalidatePrefix, isCacheFresh, setCache } from "@/lib/clientCache";
import {
  clearOfflineDailySnapshots,
  readOfflineDailySnapshot,
  readOfflineProfileSnapshot,
  saveOfflineProfileSnapshot,
} from "@/lib/offlineSnapshot";
import { toBanglaNumber } from "@/lib/scoring";
import { DialogShell } from "@/components/ui";
import { IslamicAvatar } from "@/components/me/IslamicAvatar";
import { PersonalAmalsAndBackup } from "@/components/me/PersonalAmalsAndBackup";
import { ReminderSettingsCard } from "@/components/me/ReminderSettingsCard";
import { InstallAndGuideCard } from "@/components/InstallAppCard";
import { PasswordManagerCard } from "@/components/me/PasswordManagerCard";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import { getNextMilestone } from "@/lib/progressHelpers";
import {
  readThemePreference,
  setThemePreference,
  subscribeToTheme,
  type ThemePreference,
} from "@/lib/theme";
import type { ProfileLifetimeSummary } from "@/app/api/profile/route";
import type { Gender, UserProfile } from "@/types/amal";

const DEFAULT_GOAL = DEFAULT_CAMPAIGN_DAYS;

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "light", label: "লাইট" },
  { value: "dark", label: "ডার্ক" },
  { value: "system", label: "সিস্টেম" },
];

function getServerThemePreference(): ThemePreference {
  return "system";
}

type LoadedProfile = Pick<
  UserProfile,
  | "id"
  | "full_name"
  | "gender"
  | "name_locked"
  | "email_locked"
  | "gender_locked"
  | "fajr_goal_days"
  | "role"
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
    name_locked: Boolean(profile.name_locked),
    email_locked: Boolean(profile.email_locked),
    gender_locked: Boolean(profile.gender_locked),
    fajr_goal_days: Number(profile.fajr_goal_days) || DEFAULT_GOAL,
    role: profile.role === "admin" ? "admin" : "member",
  };
}

function ThemeSelectorCard({
  themePreference,
  onChange,
  embedded = false,
}: {
  themePreference: ThemePreference;
  onChange: (next: ThemePreference) => void;
  embedded?: boolean;
}) {
  const Wrapper = embedded ? "div" : "section";
  return (
    <Wrapper className={embedded ? "p-4 sm:p-5" : "surface rounded-2xl p-5 sm:p-6"}>
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <Palette className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-text sm:text-base">থিম</h2>
          <p className="mt-0.5 text-[12px] text-muted sm:text-[13px]">
            লাইট, ডার্ক অথবা ফোনের সেটিং অনুযায়ী বেছে নিন
          </p>
        </div>
      </div>
      <div className="segmented-rail mt-3.5 grid w-full grid-cols-3">
        {THEME_OPTIONS.map((option) => {
          const active = themePreference === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className="segmented-tab min-h-9 text-[12px] sm:text-[13px]"
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </Wrapper>
  );
}

function ProfileFooter() {
  return (
    <footer className="border-t border-border/80 pt-5 pb-2 text-center text-[13px] text-muted">
      <p className="font-medium text-text">
        রিজালুল-ফজর · JUST Islamic Knowledge Seekers&apos; Society (JUST IKSS)
      </p>
      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3">
        <a
          href="https://www.facebook.com/JUST.IKSS"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-accent hover:underline"
        >
          JUST IKSS অফিসিয়াল ফেসবুক পেজ →
        </a>
      </div>
    </footer>
  );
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
  const [editEmail, setEditEmail] = useState(boot?.email ?? "");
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
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [passwordAutoExpand, setPasswordAutoExpand] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);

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
      setEditEmail(nextEmail);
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

    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash === "#password") {
        setPasswordAutoExpand(true);
        requestAnimationFrame(() => {
          document.getElementById("password")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      } else if (hash === "#custom-amals") {
        requestAnimationFrame(() => {
          document.getElementById("custom-amals")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      } else if (hash === "#reminders") {
        requestAnimationFrame(() => {
          document.getElementById("reminders")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    };

    queueMicrotask(() => {
      if (!aliveRef.current) return;
      syncFromHash();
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
      } else if (!isCacheFresh(PROFILE_CACHE_KEY, 60_000)) {
        void loadProfile();
      }
    });

    const handleOnline = () => {
      if (aliveRef.current) void loadProfile();
    };
    const handleOffline = () => {
      if (aliveRef.current) setIsOfflineMode(true);
    };

    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      aliveRef.current = false;
      window.removeEventListener("hashchange", syncFromHash);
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
    setSaveNotice(null);
    setSaved(false);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setSaveError("নাম খালি রাখা যাবে না।");
      return;
    }

    const trimmedEmail = editEmail.trim().toLowerCase();
    const hasEmailField = Boolean(email);
    if (hasEmailField && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSaveError("অনুগ্রহ করে একটি সঠিক ইমেইল অ্যাড্রেস লিখুন।");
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
          ...(hasEmailField ? { email: trimmedEmail } : {}),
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
      const nextEmail =
        typeof data.email === "string" && data.email ? data.email : email;
      const pendingVerify = Boolean(data.emailPendingVerification);

      setSavedProfile(toLoadedProfile(profile));
      setFullName(profile.full_name ?? trimmedName);
      setEmail(nextEmail);
      setEditEmail(nextEmail);
      setGender(profile.gender === "female" ? "female" : "male");
      setGoalDays(Number(profile.fajr_goal_days) || goalDays);
      setIsOfflineMode(false);

      invalidatePrefix("");
      setCache(PROFILE_CACHE_KEY, { profile, email: nextEmail, summary });
      saveOfflineProfileSnapshot({ profile, email: nextEmail, summary });
      setSaved(true);
      if (pendingVerify) {
        setSaveNotice(
          "নতুন ইমেইলে একটি নিশ্চিতকরণ লিংক পাঠানো হয়েছে। লিংকটি নিশ্চিত করার পর নতুন ইমেইল কার্যকর হবে।"
        );
      } else {
        setEditModalOpen(false);
      }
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
  const currentGender: Gender = savedProfile?.gender ?? gender;
  const genderLabel = currentGender === "female" ? "বোন" : "ভাই";
  const currentGoalDays = savedProfile?.fajr_goal_days ?? goalDays;
  const isNameLocked = Boolean(savedProfile?.name_locked);
  const isEmailLocked = Boolean(savedProfile?.email_locked);
  const isGenderLocked = Boolean(savedProfile?.gender_locked);
  const allPersonalInfoLocked = isNameLocked && isEmailLocked && isGenderLocked;
  const isChangingName =
    !isNameLocked &&
    fullName.trim() !== (savedProfile?.full_name ?? "").trim();
  const isChangingEmail =
    !isEmailLocked &&
    Boolean(email) &&
    editEmail.trim().toLowerCase() !== email.trim().toLowerCase();
  const isChangingGender =
    !isGenderLocked && gender !== savedProfile?.gender;
  const dirty =
    isChangingName ||
    isChangingEmail ||
    isChangingGender ||
    goalDays !== savedProfile?.fajr_goal_days;

  const badges = [
    {
      id: "start",
      title: "প্রথম ধাপ",
      reqLabel: "১+ দিন হিসাব",
      unlocked: summary.totalLoggedDays >= 1,
      icon: Sparkles,
    },
    {
      id: "full_day",
      title: "পূর্ণ ৫ ওয়াক্ত",
      reqLabel: "১+ দিন (৫/৫)",
      unlocked: summary.totalFullDays >= 1,
      icon: CheckCircle2,
    },
    {
      id: "fajr_3",
      title: "৩ দিন ফজর",
      reqLabel: "টানা ৩ দিন",
      unlocked: summary.bestFajrStreak >= 3,
      icon: Sunrise,
    },
    {
      id: "fajr_7",
      title: "৭ দিন ফজর",
      reqLabel: "টানা ৭ দিন",
      unlocked: summary.bestFajrStreak >= 7,
      icon: Flame,
    },
    {
      id: "fajr_14",
      title: "১৪ দিন ফজর",
      reqLabel: "টানা ১৪ দিন",
      unlocked: summary.bestFajrStreak >= 14,
      icon: Star,
    },
    {
      id: "fajr_campaign",
      title: "রিজালুল-ফজর",
      reqLabel: `টানা ${toBanglaNumber(currentGoalDays)} দিন`,
      unlocked: summary.bestFajrStreak >= currentGoalDays,
      icon: Trophy,
    },
  ];
  const unlockedBadges = badges.filter((badge) => badge.unlocked);
  const nextMilestone = getNextMilestone(summary.bestFajrStreak);
  const milestonePct = nextMilestone
    ? Math.min(100, Math.max(4, Math.round((summary.bestFajrStreak / nextMilestone.next) * 100)))
    : 100;

  return (
    <div className="bg-[var(--paper)] pb-2 lg:pb-0">
      <div className="mx-auto w-full max-w-[640px] px-[var(--rf-gutter)] pt-4 lg:max-w-[1100px] lg:pt-6">
        {loading ? (
          <div className="space-y-4" aria-label="প্রোফাইল লোড হচ্ছে">
            <div className="pg-card h-36 animate-pulse" />
            <div className="pg-card h-28 animate-pulse" />
            <div className="pg-card h-56 animate-pulse" />
          </div>
        ) : loadError ? (
          <div className="space-y-4">
            <header className="pg-card p-5">
              <h1 className="rf-display m-0 text-[24px] font-semibold text-[var(--ink)]">
                প্রোফাইল
              </h1>
            </header>

            <div className="pg-card flex flex-wrap items-center justify-between gap-4 border-[var(--kaza)]/40 p-5">
              <div className="min-w-0">
                <h2 className="text-[16px] font-semibold text-[var(--ink)]">
                  অ্যাকাউন্ট তথ্য লোড করা যায়নি
                </h2>
                <p className="mt-1 text-[14px] text-[var(--ink-muted)]">{loadError}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void loadProfile();
                }}
                className="rf-btn rf-btn-primary rf-btn-compact shrink-0"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                আবার চেষ্টা করুন
              </button>
            </div>

            <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
              <div className="space-y-4">
                <ThemeSelectorCard
                  themePreference={themePreference}
                  onChange={setThemePreference}
                />
                <InstallAndGuideCard />
              </div>
              <PersonalAmalsAndBackup userId="local" />
            </div>

            <ProfileFooter />
          </div>
        ) : (
          <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[400px_minmax(0,648px)] lg:items-start lg:gap-8">
            {/* ── Left Sticky Rail: Identity + Next Milestone + Earned Badges ── */}
            <div className="flex flex-col gap-5 lg:sticky lg:top-6">
              {/* Identity Card */}
              <section className="pg-card p-5" aria-label="প্রোফাইল পরিচয়">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <IslamicAvatar gender={currentGender} size="lg" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h1 className="rf-display m-0 truncate text-[20px] leading-7 font-semibold text-[var(--ink)]">
                          {displayName}
                        </h1>
                        <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--brand-tint)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--ink)]">
                          {genderLabel}
                        </span>
                        {savedProfile?.role === "admin" ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--brand)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--brand)]">
                            <ShieldCheck className="size-3" aria-hidden="true" />
                            অ্যাডমিন
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-0.5 truncate text-[13px] font-medium text-[var(--ink-muted)]">
                        JUST IKSS সদস্য · {toBanglaNumber(summary.totalLoggedDays)} দিন ধরে নিয়মিত
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSaveError(null);
                      setSaveNotice(null);
                      setFullName(savedProfile?.full_name ?? "");
                      setEditEmail(email);
                      setGender(savedProfile?.gender ?? "male");
                      setEditModalOpen(true);
                    }}
                    aria-label="আমার তথ্য সম্পাদনা করুন"
                    title="তথ্য সম্পাদনা করুন"
                    className="inline-grid size-10 shrink-0 place-items-center rounded-full border border-[var(--line-strong)] bg-[var(--surface-quiet)] text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-tint)]"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Full-width email & status strip so address never truncates prematurely */}
                {(email || saved) && (
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-quiet)]/70 px-3 py-2 text-[12.5px]">
                    {email ? (
                      <span className="inline-flex min-w-0 items-center gap-2 text-[var(--ink-muted)]">
                        <Mail className="size-3.5 shrink-0 text-[var(--brand)]" aria-hidden="true" />
                        <span className="truncate">{email}</span>
                      </span>
                    ) : (
                      <span />
                    )}

                    {saved ? (
                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--brand)]">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        সংরক্ষিত
                      </span>
                    ) : null}
                  </div>
                )}

                {/* Balanced 2-tile lifetime summary */}
                <div className="mt-3.5 grid grid-cols-2 divide-x divide-[var(--line)] rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] pg-num">
                  <div className="px-3.5 py-2.5">
                    <p className="m-0 text-[12px] text-[var(--ink-muted)]">মোট পয়েন্ট</p>
                    <p className="rf-display m-0 mt-0.5 text-[20px] leading-6 font-bold text-[var(--ink)]">
                      {toBanglaNumber(summary.totalPoints)}
                    </p>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <p className="m-0 text-[12px] text-[var(--ink-muted)]">সেরা ফজর ধারা</p>
                    <p className="rf-display m-0 mt-0.5 text-[20px] leading-6 font-bold text-[var(--ink)]">
                      {toBanglaNumber(summary.bestFajrStreak)} দিন
                    </p>
                  </div>
                </div>

                {savedProfile?.role === "admin" ? (
                  <div className="mt-3 flex justify-end">
                    <Link
                      href="/admin"
                      className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--brand)] hover:underline"
                    >
                      অ্যাডমিন প্যানেল
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : null}
              </section>

              {/* Next Milestone + Earned Badges Card */}
              <section className="pg-card p-5" aria-label="পরবর্তী মাইলফলক ও অর্জন">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand)]">
                      <Award className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="rf-display m-0 text-[18px] leading-6 font-semibold text-[var(--ink)]">
                        {nextMilestone
                          ? `পরের মাইলফলক: ${toBanglaNumber(nextMilestone.next)} দিন ফজর`
                          : "সব মাইলফলক অর্জিত!"}
                      </h2>
                      <p className="mt-0.5 m-0 text-[13px] text-[var(--ink-muted)]">
                        {nextMilestone
                          ? `লক্ষ্যে পৌঁছাতে আর মাত্র ${toBanglaNumber(nextMilestone.remaining)} দিন বাকি`
                          : `আলহামদুলিল্লাহ · ৫/৫ পূর্ণ দিন ${toBanglaNumber(summary.totalFullDays)} বার`}
                      </p>
                    </div>
                  </div>

                  {nextMilestone ? (
                    <span className="shrink-0 rounded-full border border-[var(--line-strong)] bg-[var(--surface-quiet)] px-2.5 py-1 text-[12px] font-semibold text-[var(--ink)] pg-num">
                      {toBanglaNumber(summary.bestFajrStreak)}/{toBanglaNumber(nextMilestone.next)} দিন
                    </span>
                  ) : null}
                </div>

                {nextMilestone ? (
                  <div className="rf-progress mt-3.5" aria-hidden="true">
                    <span style={{ width: `${milestonePct}%` }} />
                  </div>
                ) : null}

                {unlockedBadges.length > 0 ? (
                  <div className="mt-4 border-t border-[var(--line)] pt-3.5">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <p className="m-0 text-[13px] font-semibold text-[var(--ink-muted)]">
                        অর্জিত ধাপসমূহ
                      </p>
                      <span className="rounded-full bg-[var(--brand-tint)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--brand)] pg-num">
                        {toBanglaNumber(unlockedBadges.length)}টি অর্জন
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {unlockedBadges.map((badge) => {
                        const BadgeIcon = badge.icon;
                        return (
                          <div
                            key={badge.id}
                            className="flex min-w-0 items-center gap-2.5 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-quiet)] px-3 py-2"
                          >
                            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--brand-tint)] text-[var(--brand)]">
                              <BadgeIcon className="size-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="m-0 truncate text-[13px] font-semibold leading-tight text-[var(--ink)]">
                                {badge.title}
                              </p>
                              <p className="m-0 truncate text-[11px] leading-tight text-[var(--ink-muted)]">
                                {badge.reqLabel}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </section>

              <div className="hidden lg:block">
                <ProfileFooter />
              </div>
            </div>

            {/* ── Right Column: Reminders First -> Personal Amals -> Settings ── */}
            <div className="flex min-w-0 flex-col gap-5">
              {isOfflineMode ? (
                <div
                  role="status"
                  className="pg-card flex flex-wrap items-center justify-between gap-3 border-[var(--kaza)]/40 p-4"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <WifiOff className="size-4 shrink-0 text-[var(--kaza)]" aria-hidden="true" />
                    <p className="m-0 text-[14px] text-[var(--ink)]">
                      অফলাইন মোডে আছেন — সর্বশেষ সংরক্ষিত প্রোফাইল দেখানো হচ্ছে।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadProfile()}
                    className="rf-btn rf-btn-tonal rf-btn-compact shrink-0"
                  >
                    <RefreshCw className="size-4" aria-hidden="true" />
                    রিফ্রেশ
                  </button>
                </div>
              ) : null}

              {/* 1. Reminders First */}
              <div id="reminders" className="pg-card overflow-hidden">
                <ReminderSettingsCard embedded />
              </div>

              {/* 2. Personal Amals & Backup */}
              <div id="custom-amals">
                <PersonalAmalsAndBackup
                  userId={savedProfile?.id ?? "local"}
                  userName={displayName}
                />
              </div>

              {/* 3. Theme, Security & Install */}
              <div className="pg-card divide-y divide-[var(--line)] overflow-hidden">
                <ThemeSelectorCard
                  themePreference={themePreference}
                  onChange={setThemePreference}
                  embedded
                />
                <PasswordManagerCard autoExpand={passwordAutoExpand} embedded />
                <InstallAndGuideCard embedded />
              </div>

              {/* 4. Honest Privacy & Sign Out */}
              <section className="pg-card p-5">
                <div className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand)]">
                    <CloudCheck className="size-4.5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="m-0 text-[16px] font-semibold text-[var(--ink)]">
                      অ্যাকাউন্ট ও গোপনীয়তা
                    </h2>
                    <p className="mt-1 text-[14px] leading-[22px] text-[var(--ink-muted)]">
                      আপনার আমলের হিসাব আপনার অ্যাকাউন্টে নিরাপদে সংরক্ষিত থাকে। সমাজের সমন্বয় ও খোঁজখবর নেওয়ার জন্য কেবল অনুমোদিত অ্যাডমিনরাই অংশগ্রহণ ও হিসাব দেখতে পারেন।
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={loggingOut}
                  className="button button-danger mt-4 w-full"
                >
                  {loggingOut ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="size-4" aria-hidden="true" />
                  )}
                  {loggingOut ? "লগআউট হচ্ছে..." : "লগআউট করুন"}
                </button>
              </section>

              <div className="lg:hidden">
                <ProfileFooter />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit Personal Info Modal */}
      {editModalOpen && (
        <DialogShell
          title="আমার তথ্য সম্পাদনা"
          onClose={() => setEditModalOpen(false)}
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="rounded-xl border border-accent-line bg-accent-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-text">
              <strong className="font-semibold text-accent">নিয়মাবলি:</strong>{" "}
              প্রথমবার লগইন বা রেজিস্ট্রেশনের পর আপনার ব্যক্তিগত তথ্য (নাম, ইমেইল
              অ্যাড্রেস ও লিঙ্গ) <strong>সর্বোচ্চ একবারই</strong> পরিবর্তন করা
              যাবে। একবার পরিবর্তন করে সংরক্ষণ করলে সেটি স্থায়ীভাবে লক হয়ে যাবে
              এবং দ্বিতীয়বার আর পরিবর্তন করা যাবে না।
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="full-name"
                  className="block text-sm font-medium text-text"
                >
                  নাম
                </label>
                {isNameLocked ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning-bg px-2.5 py-0.5 text-[12px] font-semibold text-warning">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    পরিবর্তন লক করা
                  </span>
                ) : (
                  <span className="text-[12px] font-medium text-muted">
                    সর্বোচ্চ একবার পরিবর্তনযোগ্য
                  </span>
                )}
              </div>
              <div className="relative">
                <UserRound
                  className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="full-name"
                  type="text"
                  disabled={isNameLocked}
                  value={fullName}
                  onChange={(event) => {
                    if (isNameLocked) return;
                    setFullName(event.target.value);
                    setSaved(false);
                  }}
                  maxLength={80}
                  placeholder="যেমন: আহসান হাবিব"
                  className={`rf-input py-2.5 pl-10 pr-4 ${
                    isNameLocked ? "cursor-not-allowed opacity-70" : ""
                  }`}
                />
              </div>
              {isNameLocked ? (
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                  নাম একবার পরিবর্তনের পর লক করা হয়েছে; দ্বিতীয়বার পরিবর্তন করা যাবে না।
                </p>
              ) : isChangingName ? (
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-warning">
                  সতর্কতা: সংরক্ষণ করলে নাম স্থায়ীভাবে লক হয়ে যাবে এবং পরবর্তীতে আর পরিবর্তন করা যাবে না।
                </p>
              ) : null}
            </div>

            {email ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="profile-email"
                    className="block text-sm font-medium text-text"
                  >
                    ইমেইল অ্যাড্রেস
                  </label>
                  {isEmailLocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning-bg px-2.5 py-0.5 text-[12px] font-semibold text-warning">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      পরিবর্তন লক করা
                    </span>
                  ) : (
                    <span className="text-[12px] font-medium text-muted">
                      সর্বোচ্চ একবার পরিবর্তনযোগ্য
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="profile-email"
                    type="email"
                    disabled={isEmailLocked}
                    value={editEmail}
                    onChange={(event) => {
                      if (isEmailLocked) return;
                      setEditEmail(event.target.value);
                      setSaved(false);
                    }}
                    maxLength={254}
                    placeholder="example@email.com"
                    className={`rf-input py-2.5 pl-10 pr-4 ${
                      isEmailLocked ? "cursor-not-allowed opacity-70" : ""
                    }`}
                  />
                </div>
                {isEmailLocked ? (
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                    ইমেইল একবার পরিবর্তনের পর লক করা হয়েছে; দ্বিতীয়বার পরিবর্তন করা যাবে না।
                  </p>
                ) : isChangingEmail ? (
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-warning">
                    সতর্কতা: সংরক্ষণ করলে ইমেইল স্থায়ীভাবে লক হয়ে যাবে এবং পরবর্তীতে আর পরিবর্তন করা যাবে না।
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="block text-sm font-medium text-text">লিঙ্গ</span>
                {isGenderLocked ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning-bg px-2.5 py-0.5 text-[12px] font-semibold text-warning">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    পরিবর্তন লক করা
                  </span>
                ) : (
                  <span className="text-[12px] font-medium text-muted">
                    সর্বোচ্চ একবার পরিবর্তনযোগ্য
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { value: "male" as Gender, label: "পুরুষ" },
                    { value: "female" as Gender, label: "মহিলা" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    disabled={isGenderLocked}
                    onClick={() => {
                      if (isGenderLocked) return;
                      setGender(option.value);
                      setSaved(false);
                    }}
                    className={`min-h-11 rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                      isGenderLocked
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
                ))}
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">
                {isGenderLocked
                  ? "লিঙ্গ একবার পরিবর্তনের পর স্থায়ীভাবে লক করা হয়েছে; দ্বিতীয়বার পরিবর্তন করা যাবে না।"
                  : isChangingGender
                    ? "সতর্কতা: সংরক্ষণ করলে লিঙ্গ স্থায়ীভাবে লক হয়ে যাবে এবং পরবর্তীতে আর পরিবর্তন করা যাবে না।"
                    : "‘পুরুষ’ নির্বাচন করলে প্রতিটি ওয়াক্তে জামাতে আদায়ের অপশন দেখাবে; ‘মহিলা’ নির্বাচন করলে ওজর অপশন পাওয়া যাবে।"}
              </p>
            </div>

            {saveNotice && (
              <p role="status" className="notice notice-success">
                {saveNotice}
              </p>
            )}

            {saveError && (
              <p role="alert" className="notice notice-error">
                {saveError}
              </p>
            )}

            <button
              type="submit"
              disabled={saving || !dirty || allPersonalInfoLocked}
              className="button button-primary w-full"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  সংরক্ষণ হচ্ছে...
                </>
              ) : allPersonalInfoLocked ? (
                "সব তথ্য লক করা হয়েছে"
              ) : (
                "সংরক্ষণ করুন"
              )}
            </button>
          </form>
        </DialogShell>
      )}
    </div>
  );
}
