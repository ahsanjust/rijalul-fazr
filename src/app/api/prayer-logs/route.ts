import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  calculatePrayerScore,
  countCompletedWaqts,
  getLocalDateString,
  getSevenDayStrip,
} from "@/lib/scoring";
import {
  createEmptyPrayerLog,
  DailyPrayerLog,
  Gender,
  PRAYER_METADATA,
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
  if (typeof val === "string" && VALID_STATUSES.has(val as PrayerStatus)) {
    return val as PrayerStatus;
  }
  return "pending";
}

export async function GET(request: NextRequest) {
  const todayStr = getLocalDateString();
  const dateParam = request.nextUrl.searchParams.get("date") ?? todayStr;
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayStr;
  const strip = getSevenDayStrip(todayStr);

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      todayStr,
      log: createEmptyPrayerLog(dateStr),
      gender: "male" as Gender,
      fajrGoalDays: 40,
      weekCounts: Object.fromEntries(strip.map((d) => [d.date, 0])),
    });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({
      todayStr,
      log: createEmptyPrayerLog(dateStr),
      gender: "male" as Gender,
      fajrGoalDays: 40,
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

  const [logRes, profileRes, weekRes] = await Promise.all([
    supabase
      .from("prayer_logs")
      .select("*")
      .eq("user_id", user.id)
      .eq("log_date", dateStr)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("gender, fajr_goal_days")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("prayer_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("log_date", stripStart)
      .lte("log_date", stripEnd),
  ]);

  const weekCounts: Record<string, number> = {};
  for (const d of strip) weekCounts[d.date] = 0;
  for (const row of (weekRes.data ?? []) as DailyPrayerLog[]) {
    weekCounts[row.log_date] = countCompletedWaqts(row);
  }

  const log: DailyPrayerLog =
    (logRes.data as DailyPrayerLog | null) ?? createEmptyPrayerLog(dateStr);

  return NextResponse.json({
    todayStr,
    log,
    gender: (profileRes.data?.gender === "female" ? "female" : "male") as Gender,
    fajrGoalDays: profileRes.data?.fajr_goal_days ?? 40,
    weekCounts,
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured" },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase client unavailable" },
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

  const logDate =
    typeof body.log_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.log_date)
      ? body.log_date
      : getLocalDateString();

  const normalized: DailyPrayerLog = {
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
    daily_score: 0,
    note: typeof body.note === "string" ? body.note.slice(0, 500) : "",
  };

  // Enforce sunnah/jamat clear only? Keep user's explicit toggles, compute score server-side
  for (const meta of PRAYER_METADATA) {
    const statusKey = `${meta.key}_status` as const;
    if (normalized[statusKey] === "pending") {
      // Allow pending to keep score clean
    }
  }
  normalized.daily_score = calculatePrayerScore(normalized);

  const { data, error } = await supabase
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

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    log: data,
    completedCount: countCompletedWaqts(data as DailyPrayerLog),
  });
}
