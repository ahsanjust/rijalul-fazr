"use client";

/**
 * Only one overlay (bead popover, legend sheet, qaza sheet, DaySheet…) is open at a time.
 * Each overlay announces itself on `window`; every other open overlay closes itself.
 */
import { useEffect, useRef } from "react";

const EVENT = "rf-progress-overlay-open";

export function useExclusiveOverlay(id: string, open: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: id }));
    const handler = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== id) closeRef.current();
    };
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
  }, [id, open]);
}
