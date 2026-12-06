"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { useExclusiveOverlay } from "./useExclusiveOverlay";

export interface SheetProps {
  /** Unique per overlay; used for "only one overlay open". */
  id: string;
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
}

/**
 * Bottom sheet on mobile, 360px side dialog from 1024px up (see `.pg-sheet`).
 *
 * Built on the native <dialog>: showModal() gives the focus trap, inert background and
 * Esc for free, and the browser returns focus to the opener on close. Extras added here:
 *  - tapping the backdrop closes it,
 *  - the mobile back gesture closes it instead of leaving the page (one history entry).
 */
export function Sheet({ id, open, onClose, title, closeLabel, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useExclusiveOverlay(id, open, onClose);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Back gesture closes the sheet. Our history entry keeps the existing state object so
  // the Next.js App Router's own bookkeeping is preserved.
  useEffect(() => {
    if (!open) return;
    window.history.pushState({ ...(window.history.state ?? {}), rfSheet: id }, "");
    let handledByBack = false;
    const onPop = () => {
      handledByBack = true;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (!handledByBack && window.history.state?.rfSheet === id) window.history.back();
    };
  }, [open, id]);

  return (
    <dialog
      ref={ref}
      className="pg-sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <>
          <div className="pg-sheet-grab" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3 px-5 pt-3">
            <h2 id={titleId} className="rf-display text-[20px] leading-7 font-bold text-ink">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-brand-tint"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M6 6l12 12M18 6L6 18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
          <div className="pg-sheet-body">{children}</div>
        </>
      )}
    </dialog>
  );
}
