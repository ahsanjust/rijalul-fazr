"use client";

import type { ReactNode } from "react";
import { toBanglaNumber as num } from "@/lib/scoring";
import { bn } from "@/lib/i18n/todayBn";
import { bnP2 } from "@/lib/i18n/todayBn.part2";
import { EXTRA_AMAL_METADATA, type ExtraAmalKey } from "@/types/amal";
import { haptic } from "./haptics";
import { BookOpenIcon, CheckIcon, MoonStarIcon, ScrollTextIcon } from "./icons";
import { useChangeStamp } from "./TodayChip";
import { cx } from "./cx";

export type ToggleableExtraKey = Exclude<ExtraAmalKey, "nafl_prayer">;

export interface ExtraAmalChipsProps {
  quran: boolean;
  hadith: boolean;
  /** `nafl_prayer` flag from the log. */
  naflDone: boolean;
  /** How many nafl options are ticked in the sheet (badge shows when > 1). */
  naflCount: number;
  /** Sealed day: tiles become static icons. */
  readOnly?: boolean;
  onToggle: (key: ToggleableExtraKey) => void;
  onOpenNafl: () => void;
}

const pointsFor = (key: ExtraAmalKey) =>
  EXTRA_AMAL_METADATA.find((m) => m.key === key)?.points ?? 0;

interface TileProps {
  label: string;
  points: number;
  pressed: boolean;
  badge?: number;
  icon: ReactNode;
  readOnly: boolean;
  popup?: boolean;
  onClick: () => void;
}

function Tile({ label, points, pressed, badge = 0, icon, readOnly, popup, onClick }: TileProps) {
  const stamp = useChangeStamp(pressed);
  const stampOn = stamp && pressed;

  const content = (
    <>
      <span className="rf-tile-icon">{icon}</span>
      <span>{label}</span>
      <span className="rf-tile-points">{bnP2.plus(points)}</span>
      {pressed ? (
        <span className={cx("rf-tile-badge", stampOn && "rf-stamp")} aria-hidden="true">
          {badge > 1 ? num(badge) : <CheckIcon size={14} />}
        </span>
      ) : null}
    </>
  );

  if (readOnly) {
    return (
      <div className="rf-tile" data-static="" data-pressed={pressed}>
        {content}
        <span className="sr-only">{bn.chip.aria(label, points, pressed)}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={cx("rf-tile", stampOn && "rf-stamp")}
      data-pressed={pressed}
      aria-label={bn.chip.aria(label, points, pressed)}
      aria-pressed={popup ? undefined : pressed}
      aria-haspopup={popup ? "dialog" : undefined}
      onClick={() => {
        haptic(10);
        onClick();
      }}
    >
      {content}
    </button>
  );
}

export function ExtraAmalChips({
  quran,
  hadith,
  naflDone,
  naflCount,
  readOnly = false,
  onToggle,
  onOpenNafl,
}: ExtraAmalChipsProps) {
  return (
    <div className="rf-tiles">
      <Tile
        label={bn.extra.quran}
        points={pointsFor("quran_recitation")}
        pressed={quran}
        icon={<BookOpenIcon size={26} />}
        readOnly={readOnly}
        onClick={() => onToggle("quran_recitation")}
      />
      <Tile
        label={bn.extra.hadith}
        points={pointsFor("hadith_reading")}
        pressed={hadith}
        icon={<ScrollTextIcon size={26} />}
        readOnly={readOnly}
        onClick={() => onToggle("hadith_reading")}
      />
      <Tile
        label={bn.extra.nafl}
        points={pointsFor("nafl_prayer")}
        pressed={naflDone || naflCount > 0}
        badge={naflCount}
        icon={<MoonStarIcon size={26} />}
        popup
        // A sealed day can still open the sheet to look, but not edit (NaflSheet readOnly).
        readOnly={false}
        onClick={onOpenNafl}
      />
    </div>
  );
}
