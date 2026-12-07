import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import { getCampaignSettingsServer } from "@/lib/campaignServer";
import { getAmalDateString } from "@/lib/prayerTimes";
import {
  calculateDailyPoints,
  countCompletedWaqts,
  getSevenDayStrip,
  isValidCalendarDate,
  normalizeNaflDetails,
  normalizePrayerLog,
  pointsToPercent,
  sanitizeWaqtInvariants,
} from "@/lib/scoring";
import {
  createEmptyPrayerLog,
  DailyPrayerLog,
  Gender,
  PrayerStatus,
} from "@/types/amal";

const VALID_STATUSES = new Set<PrayerStatus>([
  "pending",
  "ontime",
  "late",
  "qaza",
  "excused",
]);

function normalizeStatus(val: unknown): PrayerStatus {
  if (val === "late") return "ontime";
  if (typeof val === "string" && VALID_STATUSES.has(val as PrayerStatus)) {
    return val as PrayerStatus;
  }
  return "pending";
}

export async function GET(request: NextRequest) {
  const todayStr = getAmalDateString();
  const dateParam = request.nextUrl.searchParams.get("date") ?? todayStr;
  const dateStr =
    isValidCalendarDate(dateParam) &&
    dateParam >= "2020-01-01" &&
    dateParam <= todayStr
      ? dateParam
      : todayStr;
  const strip = getSevenDayStrip(todayStr);

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      todayStr,
      log: createEmptyPrayerLog(dateStr),
      gender: "male" as Gender,
      userName: "",
      fajrGoalDays: DEFAULT_CAMPAIGN_DAYS,
      weekCounts: Object.fromEntries(strip.map((d) => [d.date, 0])),
    });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({
      todayStr,
      log: createEmptyPrayerLog(dateStr),
      gender: "male" as Gender,
      userName: "",
      fajrGoalDays: DEFAULT_CAMPAIGN_DAYS,
      weekCounts: Object.fromEntries(strip.map((d) => [d.date, 0])),
    });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stripStart = strip[0]?.date ?? todayStr;
  const stripEnd = strip[strip.length - 1]?.date ?? todayStr;

  const [logRes, profileRes, weekRes, campaign] = await Promise.all([
    supabase
      .from("prayer_logs")
      .select("*")
      .eq("user_id", user.id)
      .eq("log_date", dateStr)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("full_name, gender, fajr_goal_days")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("prayer_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("log_date", stripStart)
      .lte("log_date", stripEnd),
    getCampaignSettingsServer(),
  ]);

  if (profileRes.error) {
    return NextResponse.json(
      { error: "প্রোফাইল তথ্য লোড করা যায়নি।" },
      { status: 500 }
    );
  }

  const gender: Gender =
    profileRes.data?.gender === "female" ? "female" : "male";

  const weekCounts: Record<string, number> = {};
  for (const d of strip) weekCounts[d.date] = 0;
  for (const row of (weekRes.data ?? []) as DailyPrayerLog[]) {
    const cleanRow = normalizePrayerLog(row, row.log_date, gender);
    weekCounts[row.log_date] = countCompletedWaqts(cleanRow);
  }

  const log: DailyPrayerLog = normalizePrayerLog(
    logRes.data as Partial<DailyPrayerLog> | null,
    dateStr,
    gender
  );

  return NextResponse.json({
    userId: user.id,
    todayStr,
    log,
    gender,
    userName: profileRes.data?.full_name ?? "",
    fajrGoalDays: campaign.campaignDays,
    campaign,
    weekCounts,
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "সেবাটি এই মুহূর্তে চালু নেই। কিছুক্ষণ পর আবার চেষ্টা করুন।" },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "সংরক্ষণ সেবা সাময়িকভাবে অনুপলব্ধ।" },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Partial<DailyPrayerLog>;
  try {
    body = (await request.json()) as Partial<DailyPrayerLog>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rawDate = body?.log_date;
  if (!isValidCalendarDate(rawDate)) {
    return NextResponse.json(
      { error: "সংরক্ষণের জন্য সঠিক তারিখ (YYYY-MM-DD) প্রয়োজন।" },
      { status: 400 }
    );
  }

  const activeAmalDate = getAmalDateString();
  if (rawDate > activeAmalDate) {
    return NextResponse.json(
      { error: "ভবিষ্যতের তারিখে নামাজ সংরক্ষণ করা যাবে না।" },
      { status: 400 }
    );
  }
  if (rawDate < "2020-01-01") {
    return NextResponse.json(
      { error: "তারিখটি গ্রহণযোগ্য সীমার বাইরে।" },
      { status: 400 }
    );
  }
  const logDate = rawDate;

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("gender")
    .eq("id", user.id)
    .maybeSingle();

  const gender: Gender = profileRow?.gender === "female" ? "female" : "male";

  const normalizedNaflDetails = normalizeNaflDetails(body.nafl_details);
  const hasNaflSub = Object.values(normalizedNaflDetails).some(Boolean);

  const normalized = sanitizeWaqtInvariants(
    {
      log_date: logDate,
      fajr_status: normalizeStatus(body.fajr_status),
      fajr_sunnah: Boolean(body.fajr_sunnah),
      fajr_jamat: Boolean(body.fajr_jamat),
      dhuhr_status: normalizeStatus(body.dhuhr_status),
      dhuhr_sunnah: Boolean(body.dhuhr_sunnah),
      dhuhr_jamat: Boolean(body.dhuhr_jamat),
      asr_status: normalizeStatus(body.asr_status),
      asr_sunnah: Boolean(body.asr_sunnah),
      asr_jamat: Boolean(body.asr_jamat),
      maghrib_status: normalizeStatus(body.maghrib_status),
      maghrib_sunnah: Boolean(body.maghrib_sunnah),
      maghrib_jamat: Boolean(body.maghrib_jamat),
      isha_status: normalizeStatus(body.isha_status),
      isha_sunnah: Boolean(body.isha_sunnah),
      isha_jamat: Boolean(body.isha_jamat),
      quran_recitation: Boolean(body.quran_recitation),
      hadith_reading: Boolean(body.hadith_reading),
      nafl_prayer: Boolean(body.nafl_prayer) || hasNaflSub,
      nafl_details: normalizedNaflDetails,
      witr_done: Boolean(body.witr_done),
      daily_points: 0,
      daily_score: 0,
      note: typeof body.note === "string" ? body.note.slice(0, 500) : "",
    },
    gender
  );

  const dailyPoints = calculateDailyPoints(normalized, gender);
  normalized.daily_points = dailyPoints;
  normalized.daily_score = pointsToPercent(dailyPoints);

  const { data: initialData, error: initialError } = await supabase
    .from("prayer_logs")
    .upsert(
      {
        user_id: user.id,
        ...normalized,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,log_date" }
    )
    .select("*")
    .single();

  let data = initialData;
  let error = initialError;

  // Safe fallback if the remote Postgres check constraint is still capped at 45 before schema migration runs.
  if (
    error &&
    dailyPoints > 45 &&
    (error.code === "23514" || error.message?.includes("daily_points"))
  ) {
    const retry = await supabase
      .from("prayer_logs")
      .upsert(
        {
          user_id: user.id,
          ...normalized,
          daily_points: 45,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,log_date" }
      )
      .select("*")
      .single();
    data = retry.data
      ? {
          ...retry.data,
          daily_points: dailyPoints,
          daily_score: normalized.daily_score,
        }
      : retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    log: data,
    completedCount: countCompletedWaqts(data as DailyPrayerLog),
  });
}
