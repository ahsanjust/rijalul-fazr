"use client";

import { ArrowLeft, ArrowRight, RefreshCw } from "lucide-react";
import { bn, fmt } from "@/lib/i18n/progressBn";

export interface MonthNavProps {
  month: string;
  canPrev: boolean;
  canNext: boolean;
  loading?: boolean;
  onPrev: () => void;
  onNext: () => void;
  onRefresh?: () => void;
}

export function MonthNav({
  month,
  canPrev,
  canNext,
  loading = false,
  onPrev,
  onNext,
  onRefresh,
}: MonthNavProps) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onPrev}
        disabled={!canPrev || loading}
        aria-label={bn.monthNav.prev}
        className="inline-grid size-11 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface-quiet)] text-[var(--ink)] transition-colors hover:bg-[var(--brand-tint)] disabled:opacity-40"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
      </button>

      <span className="min-w-[110px] px-1.5 text-center text-[14px] font-semibold text-[var(--ink)]">
        {month ? fmt.monthYear(month) : "—"}
      </span>

      <button
        type="button"
        onClick={onNext}
        disabled={!canNext || loading}
        aria-label={bn.monthNav.next}
        className="inline-grid size-11 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface-quiet)] text-[var(--ink)] transition-colors hover:bg-[var(--brand-tint)] disabled:opacity-40"
      >
        <ArrowRight className="size-4" aria-hidden="true" />
      </button>

      {onRefresh ? (
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label={bn.monthNav.refresh}
          className="inline-grid size-11 place-items-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--brand-tint)] hover:text-[var(--ink)] disabled:opacity-40"
        >
          <RefreshCw
            className={`size-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
        </button>
      ) : null}
    </div>
  );
}
