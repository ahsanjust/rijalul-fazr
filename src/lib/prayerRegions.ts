export interface PrayerRegion {
  id: string;
  nameBn: string;
  nameEn: string;
  divisionBn: string;
  lat: number;
  lng: number;
  timezoneHours: number;
  timezone: string;
  isCustomGps?: boolean;
}

export const BANGLADESH_PRAYER_REGIONS: readonly PrayerRegion[] = [
  {
    id: "just-jashore",
    nameBn: "যশোর (JUST)",
    nameEn: "Jashore (JUST)",
    divisionBn: "খুলনা",
    lat: 23.2335,
    lng: 89.1243,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "dhaka",
    nameBn: "ঢাকা",
    nameEn: "Dhaka",
    divisionBn: "ঢাকা",
    lat: 23.8103,
    lng: 90.4125,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "chattogram",
    nameBn: "চট্টগ্রাম",
    nameEn: "Chattogram",
    divisionBn: "চট্টগ্রাম",
    lat: 22.3569,
    lng: 91.7832,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "khulna",
    nameBn: "খুলনা",
    nameEn: "Khulna",
    divisionBn: "খুলনা",
    lat: 22.8456,
    lng: 89.5403,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "rajshahi",
    nameBn: "রাজশাহী",
    nameEn: "Rajshahi",
    divisionBn: "রাজশাহী",
    lat: 24.3745,
    lng: 88.6042,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "sylhet",
    nameBn: "সিলেট",
    nameEn: "Sylhet",
    divisionBn: "সিলেট",
    lat: 24.8949,
    lng: 91.8687,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "rangpur",
    nameBn: "রংপুর",
    nameEn: "Rangpur",
    divisionBn: "রংপুর",
    lat: 25.7439,
    lng: 89.2752,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "barishal",
    nameBn: "বরিশাল",
    nameEn: "Barishal",
    divisionBn: "বরিশাল",
    lat: 22.701,
    lng: 90.3535,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "mymensingh",
    nameBn: "ময়মনসিংহ",
    nameEn: "Mymensingh",
    divisionBn: "ময়মনসিংহ",
    lat: 24.7471,
    lng: 90.4203,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "cumilla",
    nameBn: "কুমিল্লা",
    nameEn: "Cumilla",
    divisionBn: "চট্টগ্রাম",
    lat: 23.4607,
    lng: 91.1809,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "bogura",
    nameBn: "বগুড়া",
    nameEn: "Bogura",
    divisionBn: "রাজশাহী",
    lat: 24.8465,
    lng: 89.3773,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "coxsbazar",
    nameBn: "কক্সবাজার",
    nameEn: "Cox's Bazar",
    divisionBn: "চট্টগ্রাম",
    lat: 21.4272,
    lng: 92.0058,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "dinajpur",
    nameBn: "দিনাজপুর",
    nameEn: "Dinajpur",
    divisionBn: "রংপুর",
    lat: 25.6217,
    lng: 88.6354,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "kushtia",
    nameBn: "কুষ্টিয়া",
    nameEn: "Kushtia",
    divisionBn: "খুলনা",
    lat: 23.9013,
    lng: 89.1205,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "gazipur",
    nameBn: "গাজীপুর",
    nameEn: "Gazipur",
    divisionBn: "ঢাকা",
    lat: 23.9999,
    lng: 90.4203,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "narayanganj",
    nameBn: "নারায়ণগঞ্জ",
    nameEn: "Narayanganj",
    divisionBn: "ঢাকা",
    lat: 23.6238,
    lng: 90.5,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "tangail",
    nameBn: "টাঙ্গাইল",
    nameEn: "Tangail",
    divisionBn: "ঢাকা",
    lat: 24.2513,
    lng: 89.9167,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "faridpur",
    nameBn: "ফরিদপুর",
    nameEn: "Faridpur",
    divisionBn: "ঢাকা",
    lat: 23.6071,
    lng: 89.8429,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "noakhali",
    nameBn: "নোয়াখালী",
    nameEn: "Noakhali",
    divisionBn: "চট্টগ্রাম",
    lat: 22.8696,
    lng: 91.0994,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
  {
    id: "pabna",
    nameBn: "পাবনা",
    nameEn: "Pabna",
    divisionBn: "রাজশাহী",
    lat: 24.0064,
    lng: 89.2372,
    timezoneHours: 6,
    timezone: "Asia/Dhaka",
  },
] as const;

export const DEFAULT_PRAYER_REGION: PrayerRegion = BANGLADESH_PRAYER_REGIONS[0];

const REGION_STORAGE_KEY = "rf_prayer_region_v1";
const listeners = new Set<() => void>();
let cachedRaw = "";
let cachedRegion: PrayerRegion = DEFAULT_PRAYER_REGION;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getPrayerRegionById(id: string): PrayerRegion | undefined {
  return BANGLADESH_PRAYER_REGIONS.find((r) => r.id === id);
}

export function findNearestRegion(
  lat: number,
  lng: number
): { region: PrayerRegion; distanceKm: number } {
  let best = BANGLADESH_PRAYER_REGIONS[0];
  let bestDist = Infinity;
  for (const r of BANGLADESH_PRAYER_REGIONS) {
    const dist = haversineKm(lat, lng, r.lat, r.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = r;
    }
  }
  return { region: best, distanceKm: bestDist };
}

export function createGpsPrayerRegion(lat: number, lng: number): PrayerRegion {
  const roundedLat = Math.round(lat * 10000) / 10000;
  const roundedLng = Math.round(lng * 10000) / 10000;
  const { region: nearest, distanceKm } = findNearestRegion(roundedLat, roundedLng);
  const resolvedTz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Dhaka"
      : "Asia/Dhaka";
  const tzOffsetHours =
    typeof Date !== "undefined" ? -new Date().getTimezoneOffset() / 60 : 6;

  const isNearKnown = distanceKm <= 45;
  return {
    id: `gps:${roundedLat.toFixed(3)},${roundedLng.toFixed(3)}`,
    nameBn: isNearKnown ? `${nearest.nameBn} (GPS)` : "বর্তমান অবস্থান (GPS)",
    nameEn: isNearKnown ? `${nearest.nameEn} (GPS)` : "Current Location (GPS)",
    divisionBn: isNearKnown ? nearest.divisionBn : "GPS",
    lat: roundedLat,
    lng: roundedLng,
    timezoneHours: Number.isFinite(tzOffsetHours) ? tzOffsetHours : 6,
    timezone: resolvedTz,
    isCustomGps: true,
  };
}

function isValidRegion(obj: unknown): obj is PrayerRegion {
  if (!obj || typeof obj !== "object") return false;
  const r = obj as Partial<PrayerRegion>;
  return (
    typeof r.id === "string" &&
    typeof r.nameBn === "string" &&
    typeof r.lat === "number" &&
    Number.isFinite(r.lat) &&
    r.lat >= -90 &&
    r.lat <= 90 &&
    typeof r.lng === "number" &&
    Number.isFinite(r.lng) &&
    r.lng >= -180 &&
    r.lng <= 180
  );
}

export function readSavedPrayerRegion(): PrayerRegion {
  if (typeof window === "undefined") return DEFAULT_PRAYER_REGION;
  try {
    const raw = window.localStorage.getItem(REGION_STORAGE_KEY) ?? "";
    if (!raw) {
      cachedRaw = "";
      cachedRegion = DEFAULT_PRAYER_REGION;
      return cachedRegion;
    }
    if (raw === cachedRaw) return cachedRegion;
    const parsed = JSON.parse(raw) as unknown;
    if (!isValidRegion(parsed)) return DEFAULT_PRAYER_REGION;
    const normalized: PrayerRegion = {
      id: parsed.id,
      nameBn: parsed.nameBn,
      nameEn: parsed.nameEn ?? parsed.nameBn,
      divisionBn: parsed.divisionBn ?? "",
      lat: parsed.lat,
      lng: parsed.lng,
      timezoneHours:
        typeof parsed.timezoneHours === "number" &&
        Number.isFinite(parsed.timezoneHours)
          ? parsed.timezoneHours
          : 6,
      timezone:
        typeof parsed.timezone === "string" && parsed.timezone
          ? parsed.timezone
          : "Asia/Dhaka",
      isCustomGps: Boolean(parsed.isCustomGps),
    };
    cachedRaw = raw;
    cachedRegion = normalized;
    return cachedRegion;
  } catch {
    return DEFAULT_PRAYER_REGION;
  }
}

export function savePrayerRegion(region: PrayerRegion): void {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(region);
    window.localStorage.setItem(REGION_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedRegion = region;
  } catch {
    // Ignore storage quota / privacy-mode errors.
  }
  for (const listener of listeners) listener();
}

export function subscribePrayerRegion(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === REGION_STORAGE_KEY) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}
