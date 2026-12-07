"use client";

import { useMemo, useState } from "react";
import { Check, LocateFixed, MapPin, Search } from "lucide-react";
import { DialogShell } from "@/components/ui";
import {
  BANGLADESH_PRAYER_REGIONS,
  createGpsPrayerRegion,
  savePrayerRegion,
  type PrayerRegion,
} from "@/lib/prayerRegions";

export interface RegionPickerModalProps {
  open: boolean;
  activeRegion: PrayerRegion;
  onClose: () => void;
}

export function RegionPickerModal({
  open,
  activeRegion,
  onClose,
}: RegionPickerModalProps) {
  const [query, setQuery] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const filteredRegions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return BANGLADESH_PRAYER_REGIONS;
    return BANGLADESH_PRAYER_REGIONS.filter(
      (r) =>
        r.nameBn.toLowerCase().includes(q) ||
        r.nameEn.toLowerCase().includes(q) ||
        r.divisionBn.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  function handleSelect(region: PrayerRegion) {
    savePrayerRegion(region);
    onClose();
  }

  function handleUseGps() {
    setGpsError(null);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsError("এই ডিভাইসে GPS লোকেশন সুবিধা পাওয়া যায়নি।");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const gpsRegion = createGpsPrayerRegion(
          pos.coords.latitude,
          pos.coords.longitude
        );
        savePrayerRegion(gpsRegion);
        onClose();
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            "লোকেশন অনুমতি দেওয়া হয়নি। নিচের তালিকা থেকে আপনার জেলা বেছে নিন।"
          );
        } else {
          setGpsError(
            "বর্তমান লোকেশন পাওয়া যায়নি। নিচের তালিকা থেকে আপনার জেলা বেছে নিন।"
          );
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }

  return (
    <DialogShell title="আপনার অঞ্চল / লোকেশন নির্বাচন" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-[13px] leading-relaxed text-[var(--ink-muted)]">
          আপনার নির্বাচিত অঞ্চলের অক্ষাংশ-দ্রাঘিমাংশ অনুযায়ী{" "}
          <strong className="text-[var(--ink)]">AlAdhan API</strong>{" "}
          (Karachi ১৮° · হানাফী — ইসলামিক ফাউন্ডেশন মানদণ্ড) থেকে নামাজ ও নিষিদ্ধ
          সময় ডাইনামিকভাবে নির্ধারিত হয়।
        </p>

        <button
          type="button"
          onClick={handleUseGps}
          disabled={gpsLoading}
          className="rf-btn rf-btn-tonal w-full text-[14px]"
        >
          <LocateFixed className="size-4 shrink-0" aria-hidden="true" />
          <span>
            {gpsLoading
              ? "লোকেশন খোঁজা হচ্ছে..."
              : "বর্তমান GPS লোকেশন ব্যবহার করুন"}
          </span>
        </button>

        {gpsError ? (
          <p role="alert" className="notice notice-error text-[13px]">
            {gpsError}
          </p>
        ) : null}

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="জেলা খুঁজুন (যেমন: ঢাকা, চট্টগ্রাম, সিলেট...)"
            aria-label="জেলা খুঁজুন"
            className="rf-input w-full py-2.5 pr-4 pl-10 text-[14px]"
          />
        </div>

        <div className="grid max-h-[46vh] grid-cols-2 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-3">
          {filteredRegions.map((region) => {
            const active = activeRegion.id === region.id;
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => handleSelect(region)}
                aria-pressed={active}
                className="flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors"
                style={
                  active
                    ? {
                        borderColor: "var(--brand)",
                        background: "var(--brand-tint)",
                        color: "var(--ink)",
                      }
                    : {
                        borderColor: "var(--line)",
                        background: "var(--surface-quiet)",
                        color: "var(--ink)",
                      }
                }
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold">
                    {region.nameBn}
                  </span>
                  <span className="block truncate text-[11px] text-[var(--ink-muted)]">
                    {region.divisionBn} বিভাগ
                  </span>
                </span>
                {active ? (
                  <Check
                    className="h-4 w-4 shrink-0 text-[var(--brand)]"
                    aria-hidden="true"
                  />
                ) : (
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)] opacity-60"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {filteredRegions.length === 0 ? (
          <p className="py-4 text-center text-[13px] text-[var(--ink-muted)]">
            কোনো জেলা পাওয়া যায়নি। অন্য নামে খুঁজুন অথবা উপরের GPS বাটন ব্যবহার
            করুন।
          </p>
        ) : null}
      </div>
    </DialogShell>
  );
}
