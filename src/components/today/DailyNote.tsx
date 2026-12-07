"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
} from "react";
import { bn } from "@/lib/i18n/todayBn";
import { ChevronDownIcon, CheckIcon, PenLineIcon } from "./icons";

export type NoteSaveState = "idle" | "saving" | "saved";

export interface DailyNoteProps {
  /**
   * `row`       collapsed 56px row before Isha starts, and on sealed days
   * `endOfDay`  expanded Muhasabah card from Isha start until the day seals
   */
  variant: "row" | "endOfDay";
  value: string;
  onChange: (value: string) => void;
  /** Driven by the existing save behaviour. */
  saveState: NoteSaveState;
  /** Sealed day: text is shown but cannot be edited. */
  readOnly?: boolean;
  /** For "আজ {পয়েন্ট} পয়েন্ট · {n} ওয়াক্ত সম্পন্ন". */
  summary: { points: number; waqts: number };
  /** Lets the shell hide the BottomNav while the keyboard is open (spec section 4). */
  onFocusChange?: (focused: boolean) => void;
}

function SaveIndicator({ state }: { state: NoteSaveState }) {
  return (
    <span className="rf-save" aria-live="polite">
      {state === "saving" ? bn.note.saving : null}
      {state === "saved" ? (
        <>
          <CheckIcon size={16} />
          {bn.note.saved}
        </>
      ) : null}
    </span>
  );
}

export function DailyNote({
  variant,
  value,
  onChange,
  saveState,
  readOnly = false,
  summary,
  onFocusChange,
}: DailyNoteProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const caretRef = useRef<number | null>(null);
  const isComposingRef = useRef(false);
  const [isComposing, setIsComposing] = useState(false);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const titleId = useId();
  const bodyId = useId();

  if (value !== syncedValue && !isComposing) {
    setSyncedValue(value);
    setDraft(value);
  }

  // Put the caret after an inserted prompt once React has committed the new value.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (caretRef.current !== null && el) {
      el.setSelectionRange(caretRef.current, caretRef.current);
      caretRef.current = null;
    }
  }, [draft]);

  const insertPrompt = (prompt: string) => {
    const el = textareaRef.current;
    const focused = el !== null && document.activeElement === el;
    const start = focused ? (el.selectionStart ?? draft.length) : draft.length;
    const end = focused ? (el.selectionEnd ?? start) : draft.length;
    const before = draft.slice(0, start);
    const after = draft.slice(end);
    const lead = before && !before.endsWith("\n") ? "\n" : "";
    const inserted = `${lead}${prompt}\n`;
    const next = before + inserted + after;
    caretRef.current = before.length + inserted.length;
    setDraft(next);
    setSyncedValue(next);
    onChange(next);
    el?.focus();
  };

  const handleFocus = (event: FocusEvent<HTMLTextAreaElement>) => {
    onFocusChange?.(true);
    const el = event.currentTarget;
    // Wait for the keyboard to finish opening, then bring the field into view.
    window.setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 300);
  };

  const field = readOnly ? (
    value ? <p className="rf-note-readonly">{value}</p> : null
  ) : (
    <textarea
      ref={textareaRef}
      className="rf-note-field"
      lang="bn"
      rows={4}
      value={draft}
      placeholder={bn.note.placeholder}
      aria-label={variant === "endOfDay" ? bn.note.endOfDayTitle : bn.note.rowTitle}
      onCompositionStart={() => {
        isComposingRef.current = true;
        setIsComposing(true);
      }}
      onCompositionEnd={(event) => {
        isComposingRef.current = false;
        setIsComposing(false);
        const next = event.currentTarget.value;
        setDraft(next);
        setSyncedValue(next);
        onChange(next);
      }}
      onChange={(event) => {
        const next = event.target.value;
        setDraft(next);
        const composing =
          isComposingRef.current ||
          Boolean((event.nativeEvent as InputEvent | undefined)?.isComposing);
        if (!composing) {
          setSyncedValue(next);
          onChange(next);
        }
      }}
      onFocus={handleFocus}
      onBlur={() => {
        isComposingRef.current = false;
        setIsComposing(false);
        onFocusChange?.(false);
      }}
    />
  );

  /* ── Muhasabah card ──────────────────────────────────────────────────── */
  if (variant === "endOfDay") {
    return (
      <section className="rf-card rf-eod" aria-labelledby={titleId}>
        <span className="rf-card-horizon" aria-hidden="true" />

        <div>
          <h2 id={titleId} className="rf-eod-title">
            {bn.note.endOfDayTitle}
          </h2>
          <p className="rf-eod-summary">{bn.note.endOfDaySummary(summary.points, summary.waqts)}</p>
        </div>

        {!readOnly ? (
          <div className="rf-prompts">
            {[bn.note.promptGood, bn.note.promptChange].map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="rf-chip"
                data-variant="quiet"
                onClick={() => insertPrompt(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
        ) : null}

        {field}
        <SaveIndicator state={saveState} />

        <div className="rf-eod-dua">
          <p lang="ar" dir="rtl" className="rf-arabic">
            {bn.note.duaArabic}
          </p>
          <p className="rf-caption rf-muted">{bn.note.duaBangla}</p>
        </div>
      </section>
    );
  }

  /* ── Collapsed row ───────────────────────────────────────────────────── */
  const hasText = value.trim().length > 0;
  const expandable = !readOnly || hasText;
  const preview = hasText ? value.trim().split("\n")[0] : null;

  const head = (
    <>
      <PenLineIcon size={22} style={{ flex: "none", color: "var(--ink-muted)" }} />
      <span style={{ flex: "1 1 auto", minWidth: 0 }}>
        <span className="rf-row-title" id={titleId}>
          {bn.note.rowTitle}
        </span>
        {preview && !open ? (
          <span
            className="rf-row-caption"
            style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          >
            {preview}
          </span>
        ) : null}
      </span>
      {expandable ? <ChevronDownIcon className="rf-chevron" size={22} /> : null}
    </>
  );

  return (
    <div className="rf-note-row" data-open={open && expandable}>
      {expandable ? (
        <button
          type="button"
          className="rf-row-head"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((v) => !v)}
        >
          {head}
        </button>
      ) : (
        <div className="rf-row-head" data-static="">
          {head}
        </div>
      )}

      {expandable ? (
        <div id={bodyId} className="rf-collapse" data-open={open} inert={!open}>
          <div className="rf-collapse-inner">
            <div className="rf-row-body" style={{ gap: 8 }}>
              {field}
              {!readOnly ? <SaveIndicator state={saveState} /> : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
