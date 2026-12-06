"use client";

import { BookOpen, ExternalLink } from "lucide-react";
import { DialogShell } from "@/components/ui";
import { bn } from "@/lib/i18n/todayBn";
import type { ReaderKind } from "@/lib/i18n/todayBn.part2";

export interface AllReadersSheetProps {
  open: boolean;
  onClose: () => void;
  onSelectReader: (kind: ReaderKind) => void;
}

const READERS: Array<{
  kind: ReaderKind;
  title: string;
  subtitle: string;
  external?: boolean;
}> = [
  {
    kind: "yasin",
    title: "সূরা ইয়াসিন",
    subtitle: "ফজরে পড়ার জন্য · ৮৩ আয়াত",
  },
  {
    kind: "waqiah",
    title: "সূরা ওয়াকিয়া",
    subtitle: "মাগরিবে পড়ার জন্য · ৯৬ আয়াত",
  },
  {
    kind: "mulk",
    title: "সূরা মুলক",
    subtitle: "এশায় পড়ার জন্য · ৩০ আয়াত",
  },
  {
    kind: "adhkar",
    title: "সকাল-সন্ধ্যার দুআ",
    subtitle: "মাসনূন জিকির ও হেফাজতের দুআ · PDF",
    external: true,
  },
];

export function AllReadersSheet({
  open,
  onClose,
  onSelectReader,
}: AllReadersSheetProps) {
  if (!open) return null;

  return (
    <DialogShell title={bn.reader.all} onClose={onClose}>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {READERS.map((item) => (
          <li key={item.kind}>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectReader(item.kind);
              }}
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] px-4 py-3 text-left transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface)]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand)]">
                  <BookOpen className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold text-[var(--ink)]">
                    {item.title}
                  </span>
                  <span className="block text-[14px] text-[var(--ink-muted)]">
                    {item.subtitle}
                  </span>
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-[var(--brand)]">
                {bn.reader.open}
                {item.external ? <ExternalLink className="size-3.5" aria-hidden="true" /> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </DialogShell>
  );
}
