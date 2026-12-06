"use client";

import { useEffect, useRef } from "react";
import { bn } from "@/lib/i18n/todayBn";
import { cx } from "./cx";
import { haptic } from "./haptics";
import { CheckIcon } from "./icons";
import { useChangeStamp } from "./TodayChip";

export interface MyAmalItem {
  id: string;
  label: string;
  done: boolean;
}

export interface MyAmalRowProps {
  items: MyAmalItem[];
  /** Sealed day: chips are static, no add chip. */
  readOnly?: boolean;
  onToggle: (id: string) => void;
  /** Long-press (or the keyboard context-menu key) opens the existing edit/delete flow. */
  onEdit: (id: string) => void;
  /** Opens the existing add dialog. */
  onAdd: () => void;
}

const LONG_PRESS_MS = 500;

function AmalChip({
  item,
  onToggle,
  onEdit,
}: {
  item: MyAmalItem;
  onToggle: (id: string) => void;
  onEdit: (id: string) => void;
}) {
  const pressRef = useRef({ timer: 0, fired: false });
  const stamp = useChangeStamp(item.done);
  const stampOn = stamp && item.done;

  useEffect(() => () => window.clearTimeout(pressRef.current.timer), []);

  const cancel = () => window.clearTimeout(pressRef.current.timer);
  const fireEdit = () => {
    if (pressRef.current.fired) return;
    pressRef.current.fired = true;
    haptic(20);
    onEdit(item.id);
  };

  return (
    <button
      type="button"
      className={cx("rf-chip rf-amal-chip", stampOn && "rf-stamp")}
      aria-pressed={item.done}
      onPointerDown={() => {
        pressRef.current.fired = false;
        cancel();
        pressRef.current.timer = window.setTimeout(fireEdit, LONG_PRESS_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(event) => {
        // Android long-press and the keyboard context-menu key both land here.
        event.preventDefault();
        cancel();
        fireEdit();
      }}
      onClick={() => {
        if (pressRef.current.fired) {
          pressRef.current.fired = false;
          return;
        }
        haptic(10);
        onToggle(item.id);
      }}
    >
      {item.done ? <CheckIcon size={18} className={cx("rf-chip-check", stampOn && "rf-stamp")} /> : null}
      {item.label}
    </button>
  );
}

export function MyAmalRow({ items, readOnly = false, onToggle, onEdit, onAdd }: MyAmalRowProps) {
  const isEmpty = items.length === 0;

  return (
    <div>
      <div className="rf-scroller" role="group" aria-label={bn.sections.myAmal}>
        {items.map((item) =>
          readOnly ? (
            <span
              key={item.id}
              className="rf-chip rf-amal-chip"
              aria-label={`${item.label}${item.done ? `, ${bn.extra.naflSheetDone}` : ""}`}
              role="img"
              data-variant="quiet"
              style={{ cursor: "default" }}
            >
              {item.done ? <CheckIcon size={18} className="rf-chip-check" /> : null}
              {item.label}
            </span>
          ) : (
            <AmalChip key={item.id} item={item} onToggle={onToggle} onEdit={onEdit} />
          )
        )}
        {!readOnly ? (
          <button type="button" className="rf-chip rf-amal-chip rf-amal-add" onClick={onAdd}>
            {bn.myAmal.add}
          </button>
        ) : null}
      </div>

      {isEmpty && !readOnly ? (
        <p className="rf-caption rf-muted" style={{ margin: "8px 0 0" }}>
          {bn.myAmal.emptyCaption}
        </p>
      ) : null}
    </div>
  );
}
