"use client";

import type { PhaseKey } from "@/lib/prayerPhase";
import { bn } from "@/lib/i18n/todayBn";
import { bnP2, type ReaderKind } from "@/lib/i18n/todayBn.part2";
import { BookOpenIcon, MoonStarIcon } from "./icons";

export interface ReaderSuggestionCardProps {
  phase: PhaseKey;
  /** Adds the gold "জুমার দিন" chip. Pure UI; no Friday-specific reader in this pass. */
  isFriday?: boolean;
  /** Open one of the existing readers (Yasin, adhkar PDF, Waqiah, Mulk). */
  onOpenReader: (kind: ReaderKind) => void;
  /** Open the sheet listing all four existing readers. */
  onOpenAll: () => void;
}

/** One contextual card replaces the four equal reader tiles. */
export function ReaderSuggestionCard({
  phase,
  isFriday = false,
  onOpenReader,
  onOpenAll,
}: ReaderSuggestionCardProps) {
  const suggestion = bnP2.reader.byPhase[phase];

  return (
    <section className="rf-card rf-reader" aria-label={suggestion.title}>
      <span className="rf-card-horizon" aria-hidden="true" />

      <div className="rf-reader-top">
        <span className="rf-reader-icon" aria-hidden="true">
          <BookOpenIcon size={26} />
        </span>
        <div style={{ flex: "1 1 auto", minWidth: 0 }}>
          <h3 className="rf-reader-title">{suggestion.title}</h3>
          <p className="rf-reader-caption">{suggestion.caption}</p>
        </div>
        {isFriday ? (
          <span className="rf-gold-chip">
            <MoonStarIcon size={16} />
            {bn.reader.friday}
          </span>
        ) : null}
      </div>

      <div className="rf-reader-actions">
        <button
          type="button"
          className="rf-btn rf-btn-primary rf-btn-compact"
          onClick={() => onOpenReader(suggestion.kind)}
        >
          {bn.reader.open}
        </button>
        <button type="button" className="rf-btn rf-btn-text rf-btn-compact" onClick={onOpenAll}>
          {bn.reader.all}
        </button>
      </div>
    </section>
  );
}
