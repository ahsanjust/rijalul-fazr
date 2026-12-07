"use client";

import { useEffect, useId, useRef } from "react";
import { bn } from "@/lib/i18n/todayBn";
import { bnP2 } from "@/lib/i18n/todayBn.part2";
import { NAFL_SUBITEMS, type NaflDetailKey, type NaflDetailsMap } from "@/types/amal";
import { haptic } from "./haptics";
import { CheckIcon, CloseIcon } from "./icons";

export interface NaflSheetProps {
  open: boolean;
  details: NaflDetailsMap;
  /** Sealed day: the list is visible but cannot be changed. */
  readOnly?: boolean;
  onToggle: (key: NaflDetailKey, checked: boolean) => void;
  onClose: () => void;
}

/**
 * Bottom sheet on mobile, centred modal from 768px. Built on the native
 * <dialog>: showModal() gives a real focus trap, inert background, Escape to
 * close and focus return to the tile that opened it, with no extra library.
 *
 * Lists every option in NAFL_SUBITEMS (amal.ts), so it can never drift from the
 * data model.
 */
export function NaflSheet({ open, details, readOnly = false, onToggle, onClose }: NaflSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  const pushedHistoryRef = useRef(false);
  const titleId = useId();
  const captionId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      try {
        window.history.pushState({ rfSheet: "nafl" }, "");
        pushedHistoryRef.current = true;
      } catch {
        pushedHistoryRef.current = false;
      }

      const handlePopState = () => {
        if (pushedHistoryRef.current) {
          pushedHistoryRef.current = false;
          onCloseRef.current();
        }
      };
      window.addEventListener("popstate", handlePopState);
      return () => {
        window.removeEventListener("popstate", handlePopState);
        if (
          pushedHistoryRef.current &&
          window.history.state?.rfSheet === "nafl"
        ) {
          pushedHistoryRef.current = false;
          window.history.back();
        }
      };
    }

    if (dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="rf-sheet"
      aria-labelledby={titleId}
      aria-describedby={captionId}
      // Fires for Escape, the close button and dialog.close(); parent just sets open=false.
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> element itself.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="rf-sheet-handle" aria-hidden="true" />

      <div className="rf-sheet-head">
        <div>
          <h2 id={titleId} className="rf-sheet-title">
            {bn.extra.naflSheetTitle}
          </h2>
          <p id={captionId} className="rf-sheet-caption">
            {bn.extra.naflSheetCaption}
          </p>
        </div>
        <button type="button" className="rf-sheet-close" aria-label={bnP2.close} onClick={onClose}>
          <CloseIcon size={22} />
        </button>
      </div>

      <ul className="rf-sheet-list">
        {NAFL_SUBITEMS.map((item) => (
          <li key={item.key}>
            <label className="rf-check-row">
              <input
                type="checkbox"
                className="rf-check-input"
                checked={Boolean(details[item.key])}
                disabled={readOnly}
                onChange={(event) => {
                  haptic(10);
                  onToggle(item.key, event.target.checked);
                }}
              />
              <span className="rf-check-box" aria-hidden="true">
                <CheckIcon size={18} />
              </span>
              <span>
                <span className="rf-check-label">{item.labelBn}</span>
                <span className="rf-check-hint">{item.hintBn}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="rf-sheet-foot">
        <button type="button" className="rf-btn rf-btn-primary" style={{ width: "100%" }} onClick={onClose}>
          {bn.extra.naflSheetDone}
        </button>
      </div>
    </dialog>
  );
}
