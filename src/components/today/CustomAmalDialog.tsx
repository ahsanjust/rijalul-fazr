"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { DialogShell } from "@/components/ui";

export interface CustomAmalDialogProps {
  mode: "add" | "edit";
  initialTitle?: string;
  onSave: (title: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}

export function CustomAmalDialog({
  mode,
  initialTitle = "",
  onSave,
  onDelete,
  onClose,
}: CustomAmalDialogProps) {
  const [title, setTitle] = useState(initialTitle);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSave(trimmed);
    onClose();
  };

  return (
    <DialogShell
      title={mode === "add" ? "নতুন আমল যোগ করুন" : "আমল পরিবর্তন করুন"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-[14px] font-semibold text-[var(--ink)]">
            আমলের নাম
          </span>
          <input
            type="text"
            maxLength={60}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="যেমন: ১০০ বার দরূদ শরিফ বা ইস্তিগফার"
            className="rf-input w-full"
            autoFocus
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {mode === "edit" && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-danger/30 bg-danger-bg px-4 text-[14px] font-semibold text-danger"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              মুছে ফেলুন
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rf-btn rf-btn-text rf-btn-compact"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="rf-btn rf-btn-primary rf-btn-compact disabled:opacity-50"
            >
              সংরক্ষণ করুন
            </button>
          </div>
        </div>
      </form>
    </DialogShell>
  );
}
