import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceAdminClient } from "@/lib/supabase/admin";
import { getCampaignSettingsServer } from "@/lib/campaignServer";
import { evaluateProfileUpdate, readProfileLocks } from "@/lib/profileLocks";
import {
  addDaysToDateStr,
  calculateDailyPoints,
  countCompletedWaqts,
  isDayLogged,
  isFajrStreakBridgeStatus,
  isFajrStreakStatus,
  sanitizeWaqtInvariants,
} from "@/lib/scoring";
import type {
  DailyPrayerLog,
  Gender,
  PrayerStatus,
  UserProfile,
} from "@/types/amal";

export interface ProfileLifetimeSummary {
  totalLoggedDays: number;
  totalPoints: number;
  totalFullDays: number;
  totalFajrDays: number;
  bestFajrStreak: number;
}

function computeProfileSummary(
  logs: DailyPrayerLog[],
  gender: Gender
): ProfileLifetimeSummary {
  let totalLoggedDays = 0;
  let totalPoints = 0;
  let totalFullDays = 0;
  let totalFajrDays = 0;
  const fajrStatusByDate = new Map<string, PrayerStatus>();

  for (const rawRow of logs) {
    const row = sanitizeWaqtInvariants(rawRow, gender);
    if (isDayLogged(row)) {
      totalLoggedDays += 1;
      totalPoints += calculateDailyPoints(row, gender);
    }
    if (countCompletedWaqts(row) === 5) {
      totalFullDays += 1;
    }
    fajrStatusByDate.set(row.log_date, row.fajr_status);
    if (isFajrStreakStatus(row.fajr_status)) {
      totalFajrDays += 1;
    }
  }

  let bestFajrStreak = 0;
  if (logs.length > 0) {
    let cursor = logs[0].log_date;
    const endDate = logs[logs.length - 1].log_date;
    let running = 0;
    while (cursor <= endDate) {
      const st = fajrStatusByDate.get(cursor) ?? "pending";
      if (isFajrStreakStatus(st)) {
        running += 1;
        if (running > bestFajrStreak) bestFajrStreak = running;
      } else if (!isFajrStreakBridgeStatus(st, gender)) {
        running = 0;
      }
      cursor = addDaysToDateStr(cursor, 1);
    }
  }

  return {
    totalLoggedDays,
    totalPoints,
    totalFullDays,
    totalFajrDays,
    bestFajrStreak,
  };
}

const DEFAULT_FAJR_GOAL_DAYS = 30;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * GET /api/profile
 * Returns the signed-in user's profile row (creating a default one if missing).
 */
export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return jsonError("সেবাটি সাময়িকভাবে চালু নেই। কিছুক্ষণ পর আবার চেষ্টা করুন।", 503);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return jsonError("প্রোফাইল দেখতে লগইন করা প্রয়োজন।", 401);
  }

  const { data: existing, error: fetchError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (fetchError) {
    return jsonError(fetchError.message, 500);
  }

  let profile = existing as UserProfile | null;

  if (!profile) {
    const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
    const metaName =
      typeof metadata.full_name === "string" ? metadata.full_name.trim() : "";
    const emailPrefix = user.email ? user.email.split("@")[0] : "";
    const gender: Gender = metadata.gender === "female" ? "female" : "male";

    const campaign = await getCampaignSettingsServer();
    const fallbackProfile = {
      id: user.id,
      full_name: metaName || emailPrefix || "নামাজি",
      gender,
      fajr_goal_days: campaign.campaignDays || DEFAULT_FAJR_GOAL_DAYS,
    };

    const { data: created, error: createError } = await supabase
      .from("profiles")
      .insert(fallbackProfile)
      .select("*")
      .single();

    if (createError) {
      // Another request may have created the row first; read it back.
      const { data: retried } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (!retried) {
        return jsonError(createError.message, 500);
      }
      profile = retried as UserProfile;
    } else {
      profile = created as UserProfile;
    }
  }

  const genderForSummary: Gender =
    profile.gender === "female" ? "female" : "male";
  const { data: logsData, error: logsError } = await supabase
    .from("prayer_logs")
    .select("*")
    .eq("user_id", user.id)
    .order("log_date", { ascending: true });

  if (logsError) {
    return jsonError(logsError.message, 500);
  }

  const summary = computeProfileSummary(
    (logsData ?? []) as DailyPrayerLog[],
    genderForSummary
  );

  const locks = readProfileLocks(user.app_metadata, user.user_metadata);

  return NextResponse.json({
    profile: {
      ...profile,
      name_locked: locks.nameLocked,
      email_locked: locks.emailLocked,
      gender_locked: Boolean(profile.gender_locked || locks.genderLocked),
    },
    email: user.email ?? "",
    summary,
  });
}

/**
 * PATCH /api/profile
 * Updates full_name, email, gender and fajr_goal_days for the signed-in user.
 * Enforces strict one-time-only changes for name, email, and gender after
 * initial login/registration.
 */
export async function PATCH(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return jsonError("সেবাটি সাময়িকভাবে চালু নেই। কিছুক্ষণ পর আবার চেষ্টা করুন।", 503);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return jsonError("প্রোফাইল সংরক্ষণ করতে লগইন করা প্রয়োজন।", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("অনুরোধের তথ্য সঠিক নয়।", 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonError("অনুরোধের তথ্য সঠিক নয়।", 400);
  }

  const payload = body as Record<string, unknown>;

  const { data: currentRow, error: currentRowError } = await supabase
    .from("profiles")
    .select("full_name, gender")
    .eq("id", user.id)
    .maybeSingle();

  if (currentRowError) {
    return jsonError(currentRowError.message, 500);
  }

  const locks = readProfileLocks(user.app_metadata, user.user_metadata);
  const evaluation = evaluateProfileUpdate({
    currentName: typeof currentRow?.full_name === "string" ? currentRow.full_name : "",
    currentEmail: user.email ?? "",
    currentGender: currentRow?.gender === "female" ? "female" : "male",
    hasExistingProfile: Boolean(currentRow),
    locks,
    payload,
  });

  if (!evaluation.ok) {
    return jsonError(evaluation.error, evaluation.status);
  }

  const {
    fullName,
    email: nextEmail,
    gender,
    goalDays,
    isChangingName,
    isChangingEmail,
    isChangingGender,
    nextLocks,
  } = evaluation;

  const serviceDb = createServiceAdminClient();
  let effectiveEmail = user.email ?? "";
  let effectiveEmailLocked = nextLocks.emailLocked;
  let emailPendingVerification = false;

  const lockFlags = {
    name_locked: nextLocks.nameLocked,
    email_locked: nextLocks.emailLocked,
    gender_locked: nextLocks.genderLocked,
  };

  if (isChangingEmail) {
    if (serviceDb) {
      const { data: adminUpdated, error: adminEmailErr } =
        await serviceDb.auth.admin.updateUserById(user.id, {
          email: nextEmail,
          email_confirm: true,
          app_metadata: {
            ...(user.app_metadata ?? {}),
            ...lockFlags,
          },
          user_metadata: {
            ...(user.user_metadata ?? {}),
            full_name: fullName,
            ...lockFlags,
          },
        });

      if (adminEmailErr) {
        const msg = adminEmailErr.message.toLowerCase();
        const isDuplicate =
          msg.includes("already") ||
          msg.includes("exists") ||
          msg.includes("registered") ||
          msg.includes("duplicate");
        return jsonError(
          isDuplicate
            ? "এই ইমেইল অ্যাড্রেসটি ইতিমধ্যে অন্য একটি অ্যাকাউন্টে ব্যবহৃত হচ্ছে।"
            : "ইমেইল অ্যাড্রেস পরিবর্তন করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।",
          isDuplicate ? 409 : 400
        );
      }

      effectiveEmail = adminUpdated.user?.email ?? nextEmail;
    } else {
      const { data: authUpdated, error: emailErr } =
        await supabase.auth.updateUser({
          email: nextEmail,
          data: {
            full_name: fullName,
            name_locked: nextLocks.nameLocked,
            gender_locked: nextLocks.genderLocked,
          },
        });

      if (emailErr) {
        const msg = emailErr.message.toLowerCase();
        const isDuplicate =
          msg.includes("already") ||
          msg.includes("exists") ||
          msg.includes("registered");
        return jsonError(
          isDuplicate
            ? "এই ইমেইল অ্যাড্রেসটি ইতিমধ্যে অন্য একটি অ্যাকাউন্টে ব্যবহৃত হচ্ছে।"
            : "ইমেইল অ্যাড্রেস পরিবর্তন করা যায়নি।",
          isDuplicate ? 409 : 400
        );
      }

      const confirmedNow =
        authUpdated.user?.email?.trim().toLowerCase() === nextEmail;
      if (confirmedNow) {
        effectiveEmail = authUpdated.user?.email ?? nextEmail;
        await supabase.auth.updateUser({
          data: { email_locked: true },
        });
      } else {
        effectiveEmailLocked = locks.emailLocked;
        emailPendingVerification = true;
      }
    }
  } else if (isChangingName || isChangingGender) {
    if (serviceDb) {
      const { error: metaErr } = await serviceDb.auth.admin.updateUserById(
        user.id,
        {
          app_metadata: {
            ...(user.app_metadata ?? {}),
            ...lockFlags,
          },
          user_metadata: {
            ...(user.user_metadata ?? {}),
            full_name: fullName,
            ...lockFlags,
          },
        }
      );
      if (metaErr) {
        return jsonError("প্রোফাইল লক সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।", 500);
      }
    } else {
      const { error: metaErr } = await supabase.auth.updateUser({
        data: {
          full_name: fullName,
          ...lockFlags,
        },
      });
      if (metaErr) {
        return jsonError("প্রোফাইল লক সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।", 500);
      }
    }
  }

  const updates = {
    full_name: fullName,
    gender,
    fajr_goal_days: goalDays,
    updated_at: new Date().toISOString(),
  };

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select("*")
    .maybeSingle();

  if (updateError) {
    return jsonError(updateError.message, 500);
  }

  let profile = updated as UserProfile | null;

  if (!profile) {
    // Profile row was missing; create it with the submitted values.
    const { data: created, error: createError } = await supabase
      .from("profiles")
      .insert({ id: user.id, ...updates })
      .select("*")
      .single();

    if (createError) {
      return jsonError(createError.message, 500);
    }
    profile = created as UserProfile;
  }

  return NextResponse.json({
    profile: {
      ...profile,
      name_locked: nextLocks.nameLocked,
      email_locked: effectiveEmailLocked,
      gender_locked: nextLocks.genderLocked,
    },
    email: effectiveEmail,
    emailPendingVerification,
  });
}
