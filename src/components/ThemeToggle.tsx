"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import {
  getResolvedThemeSnapshot,
  getServerResolvedTheme,
  subscribeToTheme,
  toggleResolvedTheme,
} from "@/lib/theme";

export interface ThemeToggleProps {
  /** "sky" blends into Today's sky AppBar; "nav" matches standard nav bars. */
  variant?: "sky" | "nav";
  className?: string;
}

export function ThemeToggle({ variant = "nav", className = "" }: ThemeToggleProps) {
  const theme = useSyncExternalStore(
    subscribeToTheme,
    getResolvedThemeSnapshot,
    getServerResolvedTheme
  );

  const isDark = theme === "dark";
  const label = isDark ? "লাইট মোডে যান" : "ডার্ক মোডে যান";

  const baseClass =
    variant === "sky"
      ? "rf-sky-btn grid size-12 place-items-center rounded-full"
      : "inline-grid size-11 place-items-center rounded-full border border-[var(--line,var(--border))] bg-[var(--surface,transparent)] text-[var(--ink,var(--text))] transition-colors hover:bg-[var(--surface-quiet,var(--surface-2))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand,var(--accent))]";

  return (
    <button
      type="button"
      onClick={() => toggleResolvedTheme()}
      aria-label={label}
      title={label}
      className={`${baseClass} ${className}`.trim()}
    >
      {isDark ? (
        <Sun aria-hidden="true" className="size-5" />
      ) : (
        <Moon aria-hidden="true" className="size-5" />
      )}
    </button>
  );
}
