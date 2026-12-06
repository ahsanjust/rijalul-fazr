"use client";

import { useEffect } from "react";
import { evaluateAndFireReminders } from "@/lib/reminders";

/**
 * Periodically checks local reminder preferences while the dashboard is active
 * or resumed from background, firing at most one notification per type per day.
 */
export function ReminderScheduler() {
  useEffect(() => {
    void evaluateAndFireReminders();

    const interval = setInterval(() => {
      void evaluateAndFireReminders();
    }, 60_000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void evaluateAndFireReminders();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return null;
}
