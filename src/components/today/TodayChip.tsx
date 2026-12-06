"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "./cx";
import { haptic } from "./haptics";
import { CheckIcon } from "./icons";

/**
 * True for a short window after `value` changes (never on first render), so a
 * chip that is already checked on load does not play the stamp.
 */
export function useChangeStamp(value: boolean, ms = 260): boolean {
  const previous = useRef(value);
  const [stamp, setStamp] = useState(false);

  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    setStamp(true);
    const timer = window.setTimeout(() => setStamp(false), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);

  return stamp;
}

export interface TodayChipProps {
  /** Visible label, usually with points: "ফরজ +১০". */
  label: string;
  /** Shown instead of `label` on 320px screens. */
  shortLabel?: string;
  /** Full accessible name, e.g. "ফরজ, ১০ পয়েন্ট, সম্পন্ন". */
  ariaLabel: string;
  pressed: boolean;
  onToggle: () => void;
  /** Visually dimmed and inert, but still discoverable by assistive tech. */
  disabled?: boolean;
  tone?: "brand" | "kaza";
  variant?: "primary" | "quiet";
  /** "+১০" that floats off the chip when it becomes checked. */
  floatLabel?: string;
  /** Marks the chip that receives focus when a row is opened from the arc / NowCard. */
  firstChip?: boolean;
  className?: string;
}

export function TodayChip({
  label,
  shortLabel,
  ariaLabel,
  pressed,
  onToggle,
  disabled = false,
  tone = "brand",
  variant = "primary",
  floatLabel,
  firstChip = false,
  className,
}: TodayChipProps) {
  const stamp = useChangeStamp(pressed);
  const stampOn = stamp && pressed;

  return (
    <button
      type="button"
      className={cx("rf-chip", stampOn && "rf-stamp", className)}
      data-tone={tone}
      data-variant={variant}
      data-first-chip={firstChip ? "" : undefined}
      aria-pressed={pressed}
      aria-disabled={disabled || undefined}
      aria-label={ariaLabel}
      onClick={() => {
        if (disabled) return;
        haptic(10);
        onToggle();
      }}
    >
      {pressed ? (
        <CheckIcon size={18} className={cx("rf-chip-check", stampOn && "rf-stamp")} />
      ) : null}
      <span className="rf-chip-full">{label}</span>
      <span className="rf-chip-short" aria-hidden="true">
        {shortLabel ?? label}
      </span>
      {stampOn && floatLabel ? (
        <span className="rf-chip-float" aria-hidden="true">
          {floatLabel}
        </span>
      ) : null}
    </button>
  );
}
