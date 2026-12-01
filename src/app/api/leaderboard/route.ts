import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServiceAdminClient } from "@/lib/supabase/admin";
import { buildLeaderboard, type LeaderboardResponse } from "@/lib/leaderboard";
import { getLocalDateString } from "@/lib/scoring";
import type { DailyPrayerLog, Gender, PrayerStatus } from "@/types/amal";

function getValidMonth(raw: string | null, fallback: string): string {
  if (!raw || !/^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) return fallback;
  return raw;
}

function getMonthBounds(monthStr: string) {
  const [y, m] = monthStr.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    start: `${monthStr}-01`,
    end: `${monthStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + delta);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export async function GET(request: NextRequest) {
  const todayStr = getLocalDateString();
  const defaultMonth = todayStr.slice(0, 7);
  const month = getValidMonth(
    request.nextUrl.searchParams.get("month"),
    defaultMonth
  );

  const empty: LeaderboardResponse = {
    month,
    totalParticipants: 0,
    myRank: null,
    myEntry: null,
    topEntries: [],
  };

  if (!isSupabaseConfigured()) {
    return NextResponse.json(empty);
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(empty);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const serviceDb = createServiceAdminClient();
  if (!serviceDb) {
    return NextResponse.json(empty);
  }

  const { start: monthStart, end: monthEnd } = getMonthBounds(month);
  const streakLookbackStart = addDays(todayStr, -90);

  const [profilesRes, monthLogsRes, streakLogsRes] = await Promise.all([
    serviceDb
      .from("profiles")
      .select("id, full_name, gender, role")
      .neq("role", "admin"),
    serviceDb
      .from("prayer_logs")
      .select("*")
      .gte("log_date", monthStart)
      .lte("log_date", monthEnd),
    serviceDb
      .from("prayer_logs")
      .select("user_id, log_date, fajr_status")
      .gte("log_date", streakLookbackStart)
      .lte("log_date", todayStr),
  ]);

  if (profilesRes.error || monthLogsRes.error) {
    return NextResponse.json(empty);
  }

  const profiles = (profilesRes.data ?? []).map((p) => ({
    id: String(p.id),
    full_name: typeof p.full_name === "string" ? p.full_name : "",
    gender: (p.gender === "female" ? "female" : "male") as Gender,
  }));

  const monthLogs = (monthLogsRes.data ?? []) as DailyPrayerLog[];
  const streakLogs = (streakLogsRes.data ?? []) as Array<{
    user_id: string;
    log_date: string;
    fajr_status: PrayerStatus;
  }>;

  const leaderboard = buildLeaderboard({
    month,
    todayStr,
    currentUserId: user.id,
    profiles,
    monthLogs,
    streakLogs,
    limit: 15,
  });

  return NextResponse.json(leaderboard);
}
