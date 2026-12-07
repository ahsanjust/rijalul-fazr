import { NextResponse } from "next/server";
import {
  parseAladhanTimeToMinutes,
  type DailyPrayerSchedule,
} from "@/lib/prayerTimes";

interface AladhanCalendarEntry {
  timings?: Record<string, string>;
  date?: {
    gregorian?: {
      date?: string; // DD-MM-YYYY
    };
  };
  meta?: {
    timezone?: string;
    method?: {
      id?: number;
      name?: string;
    };
    school?: string;
  };
}

interface AladhanCalendarResponse {
  code?: number;
  status?: string;
  data?: AladhanCalendarEntry[];
}

function parseMonthParam(rawMonth: string | null, rawDate: string | null): string | null {
  if (rawMonth && /^\d{4}-\d{2}$/.test(rawMonth)) {
    const monthNum = Number(rawMonth.slice(5, 7));
    if (monthNum >= 1 && monthNum <= 12) return rawMonth;
  }
  if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const monthNum = Number(rawDate.slice(5, 7));
    if (monthNum >= 1 && monthNum <= 12) return rawDate.slice(0, 7);
  }
  return null;
}

function parseDmyToYmd(dmy: string | undefined): string | null {
  if (!dmy) return null;
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dmy.trim());
  if (!match) return null;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLat = searchParams.get("lat");
  const rawLng = searchParams.get("lng");
  const lat = rawLat !== null && rawLat.trim() !== "" ? Number(rawLat) : NaN;
  const lng = rawLng !== null && rawLng.trim() !== "" ? Number(rawLng) : NaN;
  const month = parseMonthParam(
    searchParams.get("month"),
    searchParams.get("date")
  );

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    !month
  ) {
    return NextResponse.json(
      { error: "Invalid coordinates or month parameter." },
      { status: 400 }
    );
  }

  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  const roundedLat = lat.toFixed(4);
  const roundedLng = lng.toFixed(4);

  const upstreamUrl = `https://api.aladhan.com/v1/calendar/${year}/${monthNum}?latitude=${roundedLat}&longitude=${roundedLng}&method=1&school=1`;

  try {
    const res = await fetch(upstreamUrl, {
      headers: { Accept: "application/json" },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Upstream AlAdhan service returned an error." },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as AladhanCalendarResponse;
    if (payload.code !== 200 || !Array.isArray(payload.data)) {
      return NextResponse.json(
        { error: "Unexpected AlAdhan payload format." },
        { status: 502 }
      );
    }

    const days: Record<string, DailyPrayerSchedule> = {};
    let timezone = "Asia/Dhaka";
    let methodName = "University of Islamic Sciences, Karachi";

    for (const entry of payload.data) {
      const ymd = parseDmyToYmd(entry.date?.gregorian?.date);
      const t = entry.timings;
      if (!ymd || !t) continue;

      const fajr = parseAladhanTimeToMinutes(t.Fajr ?? "");
      const sunrise = parseAladhanTimeToMinutes(t.Sunrise ?? "");
      const dhuhr = parseAladhanTimeToMinutes(t.Dhuhr ?? "");
      const asr = parseAladhanTimeToMinutes(t.Asr ?? "");
      const sunset = parseAladhanTimeToMinutes(t.Sunset ?? t.Maghrib ?? "");
      const maghrib = parseAladhanTimeToMinutes(t.Maghrib ?? "");
      const isha = parseAladhanTimeToMinutes(t.Isha ?? "");

      if (
        fajr === null ||
        sunrise === null ||
        dhuhr === null ||
        asr === null ||
        sunset === null ||
        maghrib === null ||
        isha === null
      ) {
        continue;
      }

      days[ymd] = { fajr, sunrise, dhuhr, asr, sunset, maghrib, isha };
      if (entry.meta?.timezone) timezone = entry.meta.timezone;
      if (entry.meta?.method?.name) methodName = entry.meta.method.name;
    }

    if (Object.keys(days).length === 0) {
      return NextResponse.json(
        { error: "No valid prayer schedule entries returned." },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        source: "aladhan",
        methodName,
        school: "Hanafi",
        timezone,
        month,
        days,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to reach AlAdhan prayer times API." },
      { status: 504 }
    );
  }
}
