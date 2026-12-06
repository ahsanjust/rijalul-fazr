"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { bn } from "@/lib/i18n/todayBn";
import { bnP2 } from "@/lib/i18n/todayBn.part2";
import { CloseIcon } from "./icons";

type ToastId = string | number;

export type TodayToastModel =
  /** After a quick log. 5s, one level of undo (spec 5.2 / section 8). */
  | { kind: "undo"; id: ToastId; waqtName: string; points: number }
  /** Optimistic save failed; the chip has already reverted. */
  | { kind: "error"; id: ToastId }
  /** Plain message, e.g. bn.errors.offline once per session. Auto-hides after 6s. */
  | { kind: "info"; id: ToastId; message: string }
  /** Fajr started while the app was open. Stays until the member taps. */
  | { kind: "newDay"; id: ToastId };

export interface TodayToastProps {
  /** One toast at a time. Give every new quick log a fresh `id` so the timer restarts. */
  toast: TodayToastModel | null;
  onUndo: () => void;
  onRetry: () => void;
  onNewDay: () => void;
  onDismiss: (id: ToastId) => void;
}

const UNDO_MS = 5000;
const INFO_MS = 6000;

export function TodayToast({ toast, onUndo, onRetry, onNewDay, onDismiss }: TodayToastProps) {
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  });

  const id = toast?.id;
  const duration = toast?.kind === "undo" ? UNDO_MS : toast?.kind === "info" ? INFO_MS : null;

  useEffect(() => {
    if (id === undefined || duration === null) return;
    const timer = window.setTimeout(() => dismissRef.current(id), duration);
    return () => window.clearTimeout(timer);
  }, [id, duration]);

  return (
    <div className="rf-toast-region">
      {/* Persistent polite live region so screen readers announce inserted toasts. */}
      <div role="status" aria-live="polite" style={{ width: "100%", display: "flex", justifyContent: "center" }}>
        {toast ? (
          <div
            key={toast.id}
            className="rf-toast"
            role={toast.kind === "error" ? "alert" : undefined}
            style={duration ? ({ "--toast-ms": `${duration}ms` } as CSSProperties) : undefined}
          >
            <p className="rf-toast-msg" style={{ margin: 0 }}>
              {toast.kind === "undo" && bn.now.undoToast(toast.waqtName, toast.points)}
              {toast.kind === "error" && bn.errors.saveFailed}
              {toast.kind === "info" && toast.message}
              {toast.kind === "newDay" && bn.newDay.toast}
            </p>

            {toast.kind === "undo" ? (
              <button type="button" className="rf-toast-action" onClick={onUndo}>
                {bn.now.undo}
              </button>
            ) : null}
            {toast.kind === "error" ? (
              <button type="button" className="rf-toast-action" onClick={onRetry}>
                {bn.errors.retry}
              </button>
            ) : null}
            {toast.kind === "newDay" ? (
              <button type="button" className="rf-toast-action" onClick={onNewDay}>
                {bn.newDay.button}
              </button>
            ) : null}
            {toast.kind !== "undo" ? (
              <button
                type="button"
                className="rf-toast-x"
                aria-label={bnP2.close}
                onClick={() => onDismiss(toast.id)}
              >
                <CloseIcon size={20} />
              </button>
            ) : null}

            {duration ? <span className="rf-toast-timer" aria-hidden="true" /> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
