"use client";

import { useEffect, useState } from "react";
import { Download, FileText, Loader2, Share2 } from "lucide-react";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import { bn } from "@/lib/i18n/progressBn";
import {
  getSavedReportLanguage,
  saveReportLanguage,
  type ReportLanguage,
} from "@/lib/reportPrefs";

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
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    const saved = getSavedReportLanguage();
    const shareSupported =
      typeof navigator !== "undefined" && typeof navigator.canShare === "function";
    queueMicrotask(() => {
      if (saved !== "bn") setReportLang(saved);
      if (shareSupported) setCanShare(true);
    });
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
      {/* Header row: title + compact language switcher aligned cleanly like chart cards */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="rf-display m-0 text-[20px] leading-7 font-semibold text-[var(--ink)]">
          {bn.report.title}
        </h2>

        <div
          role="group"
          aria-label="রিপোর্টের ভাষা"
          className="inline-flex shrink-0 rounded-full border border-[var(--line-strong)] bg-[var(--surface-quiet)] p-0.5"
        >
          {(["bn", "en"] as const).map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={reportLang === code}
              onClick={() => handleLangChange(code)}
              className={`!min-h-[34px] min-w-[44px] rounded-full px-3 text-[12px] font-semibold transition-colors ${
                reportLang === code
                  ? "bg-[var(--brand)] text-[var(--on-brand)] shadow-xs"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {code === "bn" ? "বাংলা" : "EN"}
            </button>
          ))}
        </div>
      </div>

      {/* Preview box: crisp A4 thumbnail + summary copy + format metadata */}
      <div className="mt-3.5 flex items-center gap-3.5 rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] p-3.5">
        <svg
          width="48"
          height="64"
          viewBox="0 0 72 100"
          aria-hidden="true"
          className="shrink-0 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] shadow-xs"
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
          <p className="text-[13.5px] leading-[20px] text-[var(--ink-muted)]">
            {!hasRecentLogs
              ? bn.report.noLogs
              : isOffline
                ? bn.report.offline
                : bn.report.caption}
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--ink)] ring-1 ring-[var(--line)]">
            <FileText className="size-3 text-[var(--brand)]" aria-hidden="true" />
            <span>
              A4 PDF · {reportLang === "bn" ? "বাংলা সংস্করণ" : "English Edition"}
            </span>
          </p>
        </div>
      </div>

      {/* Edge-to-edge action row */}
      <div className="mt-3.5 flex items-center gap-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => void handleDownload(false)}
          className="rf-btn rf-btn-primary rf-btn-compact min-w-0 flex-1 disabled:opacity-45"
        >
          {status === "generating" ? (
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="size-4 shrink-0" aria-hidden="true" />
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
            className="rf-btn rf-btn-tonal rf-btn-compact shrink-0 px-4 disabled:opacity-45"
          >
            <Share2 className="size-4 shrink-0" aria-hidden="true" />
            <span>{bn.report.share}</span>
          </button>
        ) : null}
      </div>

      {status === "success" ? (
        <p role="status" className="mt-2.5 text-[13px] font-semibold text-[var(--brand)]">
          {bn.report.success}
        </p>
      ) : null}
      {status === "error" ? (
        <div role="alert" className="mt-2.5 flex flex-wrap items-center gap-2 text-[13px]">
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
    </section>
  );
}
