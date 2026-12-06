"use client";

import { useEffect, useState } from "react";
import { Download, Loader2, Share2 } from "lucide-react";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import { bn } from "@/lib/i18n/progressBn";
import {
  getSavedReportLanguage,
  saveReportLanguage,
  type ReportLanguage,
} from "@/lib/pdfReport";

export interface ReportCardProps {
  analytics: AnalyticsApiResponse;
  hasRecentLogs: boolean;
  isOffline: boolean;
}

export function ReportCard({
  analytics,
  hasRecentLogs,
  isOffline,
}: ReportCardProps) {
  const [status, setStatus] = useState<
    "idle" | "generating" | "success" | "error"
  >("idle");
  const [reportLang, setReportLang] = useState<ReportLanguage>("bn");
  const [canShare] = useState(() =>
    typeof navigator !== "undefined" && typeof navigator.canShare === "function"
  );

  useEffect(() => {
    const saved = getSavedReportLanguage();
    if (saved !== "bn") {
      queueMicrotask(() => setReportLang(saved));
    }
  }, []);

  const handleLangChange = (next: ReportLanguage) => {
    setReportLang(next);
    saveReportLanguage(next);
  };

  const handleDownload = async (share = false) => {
    if (!hasRecentLogs || status === "generating") return;
    setStatus("generating");
    try {
      const { downloadUserMonthlyPdfReport } = await import("@/lib/pdfReport");
      await downloadUserMonthlyPdfReport(analytics, { lang: reportLang });
      if (share && canShare && navigator.share) {
        try {
          await navigator.share({
            title: bn.report.title,
            text: bn.report.caption,
          });
        } catch {
          // User cancelled share sheet
        }
      }
      setStatus("success");
      window.setTimeout(() => setStatus("idle"), 2800);
    } catch {
      setStatus("error");
    }
  };

  const disabled = !hasRecentLogs || isOffline || status === "generating";

  return (
    <section aria-label={bn.report.title} className="pg-card p-5">
      <div className="flex items-start gap-4">
        {/* Decorative A4 thumbnail */}
        <svg
          width="72"
          height="100"
          viewBox="0 0 72 100"
          aria-hidden="true"
          className="shrink-0 rounded-xl border border-[var(--line)] bg-[var(--surface-quiet)] shadow-xs"
        >
          <rect x="6" y="6" width="60" height="16" rx="4" fill="var(--hero-700)" />
          <circle cx="14" cy="34" r="3.5" fill="var(--cat-fajr)" />
          <circle cx="24" cy="34" r="3.5" fill="var(--cat-fajr)" />
          <circle cx="34" cy="34" r="3.5" fill="var(--cat-four)" />
          <circle cx="44" cy="34" r="3.5" fill="var(--cat-fajr)" />
          <circle cx="54" cy="34" r="3.5" fill="var(--gold-500)" />
          <rect x="8" y="48" width="56" height="6" rx="3" fill="var(--line-strong)" />
          <rect x="8" y="60" width="44" height="6" rx="3" fill="var(--line)" />
          <rect x="8" y="72" width="50" height="6" rx="3" fill="var(--line)" />
          <rect x="8" y="84" width="32" height="6" rx="3" fill="var(--brand-tint)" />
        </svg>

        <div className="min-w-0 flex-1">
          <h2 className="rf-display m-0 text-[20px] leading-7 font-semibold text-[var(--ink)]">
            {bn.report.title}
          </h2>
          <p className="mt-1 text-[14px] leading-[22px] text-[var(--ink-muted)]">
            {!hasRecentLogs
              ? bn.report.noLogs
              : isOffline
                ? bn.report.offline
                : bn.report.caption}
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="রিপোর্টের ভাষা"
              className="inline-flex rounded-full border border-[var(--line)] bg-[var(--surface-quiet)] p-0.5"
            >
              {(["bn", "en"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={reportLang === code}
                  onClick={() => handleLangChange(code)}
                  className={`min-h-8 rounded-full px-2.5 text-[12px] font-semibold transition-colors ${
                    reportLang === code
                      ? "bg-[var(--brand)] text-[var(--on-brand)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {code === "bn" ? "বাংলা" : "EN"}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={disabled}
              onClick={() => void handleDownload(false)}
              className="rf-btn rf-btn-primary rf-btn-compact disabled:opacity-45"
            >
              {status === "generating" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="size-4" aria-hidden="true" />
              )}
              <span>
                {status === "generating"
                  ? bn.report.generating
                  : bn.report.download}
              </span>
            </button>

            {canShare ? (
              <button
                type="button"
                disabled={disabled}
                onClick={() => void handleDownload(true)}
                aria-label={bn.report.share}
                className="rf-btn rf-btn-tonal rf-btn-compact disabled:opacity-45"
              >
                <Share2 className="size-4" aria-hidden="true" />
                <span>{bn.report.share}</span>
              </button>
            ) : null}
          </div>

          {status === "success" ? (
            <p role="status" className="mt-2 text-[14px] font-semibold text-[var(--brand)]">
              {bn.report.success}
            </p>
          ) : null}
          {status === "error" ? (
            <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 text-[14px]">
              <span className="font-semibold text-[var(--kaza)]">{bn.report.error}</span>
              <button
                type="button"
                onClick={() => void handleDownload(false)}
                className="pg-text-btn"
              >
                {bn.report.retry}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
