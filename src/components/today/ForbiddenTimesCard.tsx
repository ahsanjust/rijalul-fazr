"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, Clock, MapPin } from "lucide-react";
import {
  formatCountdownHmsBn,
  type ForbiddenTimeKey,
  type ForbiddenTimeWindow,
} from "@/lib/prayerTimes";
import { bn } from "@/lib/i18n/todayBn";

export interface ForbiddenTimesCardProps {
  windows: ForbiddenTimeWindow[];
  activeKey: ForbiddenTimeKey | null;
  secondsRemaining?: number;
  isPastDay?: boolean;
  locationNameBn?: string;
  source?: "aladhan" | "fallback";
  onOpenRegionPicker?: () => void;
}

export function ForbiddenTimesCard({
  windows,
  activeKey,
  secondsRemaining = 0,
  isPastDay = false,
  locationNameBn,
  source = "aladhan",
  onOpenRegionPicker,
}: ForbiddenTimesCardProps) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const activeWindow = activeKey
    ? windows.find((w) => w.key === activeKey) ?? null
    : null;
  const resolvedLocation = locationNameBn || bn.forbidden.locationBadge;

  return (
    <section
      aria-label={bn.forbidden.cardTitle}
      className="rf-card px-4 py-3.5 sm:px-5 sm:py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            style={{
              background: "color-mix(in srgb, var(--kaza) 14%, transparent)",
              color: "var(--kaza)",
            }}
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h3 className="m-0 text-[14px] font-semibold text-[var(--ink)] sm:text-[15px]">
            {bn.forbidden.cardTitle}
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!isPastDay && activeWindow ? (
            <span
              role="status"
              className="rf-num inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold"
              style={{
                background: "color-mix(in srgb, var(--kaza) 15%, transparent)",
                color: "var(--kaza)",
              }}
            >
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {bn.forbidden.activeBadge} · {formatCountdownHmsBn(secondsRemaining)}
              </span>
            </span>
          ) : null}

          {onOpenRegionPicker ? (
            <button
              type="button"
              onClick={onOpenRegionPicker}
              className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line-strong)] bg-[var(--surface-quiet)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)]"
              aria-label={`অঞ্চল পরিবর্তন করুন (বর্তমান: ${resolvedLocation})`}
            >
              <MapPin className="h-3 w-3 shrink-0 text-[var(--brand)]" aria-hidden="true" />
              <span>{resolvedLocation}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] bg-[var(--surface-quiet)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{resolvedLocation}</span>
            </span>
          )}
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {windows.map((win) => {
          const isActive = !isPastDay && activeKey === win.key;
          return (
            <div
              key={win.key}
              className="rounded-xl border px-3 py-2.5 transition-colors"
              style={
                isActive
                  ? {
                      borderColor: "var(--kaza)",
                      background:
                        "color-mix(in srgb, var(--kaza) 10%, var(--surface))",
                    }
                  : {
                      borderColor: "var(--line)",
                      background: "var(--surface-quiet)",
                    }
              }
            >
              <div className="flex items-center justify-between gap-2 sm:block">
                <dt
                  className="text-[12px] font-semibold"
                  style={{ color: isActive ? "var(--kaza)" : "var(--ink)" }}
                >
                  {win.shortLabelBn}
                </dt>
                <dd className="rf-num m-0 text-[13px] font-semibold text-[var(--ink)] sm:mt-0.5 sm:text-[14px]">
                  {win.rangeBn}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <p className="m-0 text-[12px] leading-relaxed text-[var(--ink-muted)]">
          {activeWindow ? activeWindow.noteBn : bn.forbidden.disclaimer}
        </p>
        <button
          type="button"
          onClick={() => setRulesOpen((prev) => !prev)}
          aria-expanded={rulesOpen}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-[var(--brand)] hover:bg-[var(--brand-tint)]"
        >
          <span>
            {rulesOpen ? bn.forbidden.ruleToggleHide : bn.forbidden.ruleToggleShow}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              rulesOpen ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {rulesOpen ? (
        <div className="mt-2.5 space-y-2 border-t border-[color:var(--line)] pt-2.5 text-[12px] leading-relaxed text-[var(--ink-muted)]">
          <ul className="space-y-1.5">
            {windows.map((win) => (
              <li key={win.key}>
                <strong className="text-[var(--ink)]">
                  {win.shortLabelBn} ({win.rangeBn}):
                </strong>{" "}
                {win.noteBn}
              </li>
            ))}
          </ul>
          <p className="m-0 rounded-lg bg-[var(--surface-quiet)] px-2.5 py-2 text-[11px] text-[var(--ink-muted)]">
            <strong className="text-[var(--ink)]">তথ্যের উৎস:</strong>{" "}
            {source === "aladhan"
              ? "AlAdhan API (University of Islamic Sciences, Karachi ১৮° · হানাফী — ইসলামিক ফাউন্ডেশন বাংলাদেশ মানদণ্ড) থেকে নির্বাচিত অঞ্চলের সূর্যোদয়, যোহর ও সূর্যাস্ত অনুযায়ী।"
              : "অফলাইনে থাকায় আপনার নির্বাচিত অঞ্চলের জ্যোতির্বিজ্ঞানভিত্তিক (Karachi ১৮° · হানাফী) স্থানীয় হিসাব দেখানো হচ্ছে।"}
          </p>
        </div>
      ) : null}
    </section>
  );
}
