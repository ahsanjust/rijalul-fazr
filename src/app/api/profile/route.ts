import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  calculateDailyPoints,
  countCompletedWaqts,
  isDayLogged,
  isPrayerDone,
} from "@/lib/scoring";
import type { DailyPrayerLog, Gender, UserProfile } from "@/types/amal";

export interface ProfileLifetimeSummary {
  totalLoggedDays: number;
  totalPoints: number;
  totalFullDays: number;
  totalFajrDays: number;
  bestFajrStreak: number;
}

function addOneDay(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + 1);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function computeProfileSummary(
  logs: DailyPrayerLog[],
  gender: Gender
): ProfileLifetimeSummary {
  let totalLoggedDays = 0;
  let totalPoints = 0;
  let totalFullDays = 0;
  let totalFajrDays = 0;
  let bestFajrStreak = 0;
  let currentRun = 0;
  let prevFajrDate = "";

  for (const row of logs) {
    if (isDayLogged(row)) {
      totalLoggedDays += 1;
      totalPoints += calculateDailyPoints(row, gender);
    }
    if (countCompletedWaqts(row) === 5) {
      totalFullDays += 1;
    }
    if (isPrayerDone(row.fajr_status)) {
      totalFajrDays += 1;
      if (prevFajrDate && addOneDay(prevFajrDate) === row.log_date) {
        currentRun += 1;
      } else {
        currentRun = 1;
      }
      prevFajrDate = row.log_date;
      if (currentRun > bestFajrStreak) bestFajrStreak = currentRun;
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

    const fallbackProfile = {
      id: user.id,
      full_name: metaName || emailPrefix || "নামাজি",
      gender,
      fajr_goal_days: DEFAULT_FAJR_GOAL_DAYS,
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
  const { data: logsData } = await supabase
    .from("prayer_logs")
    .select("*")
    .eq("user_id", user.id)
    .order("log_date", { ascending: true });

  const summary = computeProfileSummary(
    (logsData ?? []) as DailyPrayerLog[],
    genderForSummary
  );

  const genderLocked = Boolean(
    profile.gender_locked || user.user_metadata?.gender_locked
  );

  return NextResponse.json({
    profile: { ...profile, gender_locked: genderLocked },
    email: user.email ?? "",
    summary,
  });
}

/**
 * PATCH /api/profile
 * Updates full_name, gender and fajr_goal_days for the signed-in user.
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

  if (typeof payload.full_name !== "string") {
    return jsonError("নাম অবশ্যই টেক্সট হতে হবে।", 400);
  }
  const fullName = payload.full_name.trim();
  if (!fullName) {
    return jsonError("নাম খালি রাখা যাবে না।", 400);
  }
  if (fullName.length > 80) {
    return jsonError("নাম ৮০ অক্ষরের মধ্যে হতে হবে।", 400);
  }

  if (payload.gender !== "male" && payload.gender !== "female") {
    return jsonError("লিঙ্গ পুরুষ অথবা মহিলা হতে হবে।", 400);
  }
  const gender: Gender = payload.gender === "female" ? "female" : "male";

  const goalDays = payload.fajr_goal_days;
  if (
    typeof goalDays !== "number" ||
    !Number.isInteger(goalDays) ||
    goalDays < 1 ||
    goalDays > 365
  ) {
    return jsonError("ফজর লক্ষ্য ১ থেকে ৩৬৫ দিনের মধ্যে হতে হবে।", 400);
  }

  const { data: currentRow } = await supabase
    .from("profiles")
    .select("gender")
    .eq("id", user.id)
    .maybeSingle();

  const currentGender: Gender =
    currentRow?.gender === "female" ? "female" : "male";
  const alreadyLocked = Boolean(user.user_metadata?.gender_locked);
  const isChangingGender = Boolean(currentRow) && gender !== currentGender;

  if (alreadyLocked && isChangingGender) {
    return jsonError(
      "লিঙ্গ সর্বোচ্চ একবারই পরিবর্তন করা যায়। পরিবর্তনের প্রয়োজন হলে অ্যাডমিনের সাথে যোগাযোগ করুন।",
      403
    );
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

  if (isChangingGender && !alreadyLocked) {
    await supabase.auth.updateUser({
      data: { gender_locked: true },
    });
  }

  return NextResponse.json({
    profile: {
      ...profile,
      gender_locked: alreadyLocked || isChangingGender,
    },
  });
}
