"use client";

import { memo, useState, useSyncExternalStore } from "react";
import { Bell, BellRing, Check } from "lucide-react";
import {
  DEFAULT_REMINDER_PREFS,
  getNotificationPermissionState,
  readReminderPreferences,
  saveReminderPreferences,
  showLocalNotification,
  subscribeReminderPreferences,
  type ReminderPreferences,
} from "@/lib/reminders";

interface ReminderSettingsCardProps {
  embedded?: boolean;
}

export const ReminderSettingsCard = memo(function ReminderSettingsCard({
  embedded = false,
}: ReminderSettingsCardProps) {
  const prefs = useSyncExternalStore(
    subscribeReminderPreferences,
    readReminderPreferences,
    () => DEFAULT_REMINDER_PREFS
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >(() => getNotificationPermissionState());

  async function enableWithPermission(nextPrefs: ReminderPreferences) {
    setStatusMsg(null);
    const currentPerm = getNotificationPermissionState();
    setPermission(currentPerm);

    if (currentPerm === "unsupported") {
      setStatusMsg("এই ব্রাউজারে নোটিফিকেশন সমর্থিত নয়।");
      return;
    }

    if (currentPerm === "denied") {
      setStatusMsg(
        "নোটিফিকেশন ব্লক করা আছে। ফোনের বা ব্রাউজারের সেটিংস থেকে অনুমতি চালু করুন।"
      );
      return;
    }

    if (currentPerm === "default") {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        setStatusMsg("নোটিফিকেশন অনুমতি দেওয়া হয়নি।");
        return;
      }
    }

    saveReminderPreferences(nextPrefs);
    setStatusMsg("রিমাইন্ডার চালু হয়েছে।");
  }

  function handleMasterToggle() {
    if (prefs.enabled) {
      saveReminderPreferences({ ...prefs, enabled: false });
      setStatusMsg("রিমাইন্ডার বন্ধ করা হয়েছে।");
      return;
    }
    void enableWithPermission({ ...prefs, enabled: true });
  }

  function handleSubToggle(
    key: "fajrStart" | "endingSoon" | "forbiddenTime" | "ishaSleep"
  ) {
    const next = { ...prefs, [key]: !prefs[key] };
    saveReminderPreferences(next);
  }

  async function handleTestNotification() {
    setStatusMsg(null);
    const currentPerm = getNotificationPermissionState();
    if (currentPerm !== "granted") {
      await enableWithPermission({ ...prefs, enabled: true });
      if (getNotificationPermissionState() !== "granted") return;
    }
    const ok = await showLocalNotification(
      "রিজালুল-ফজর রিমাইন্ডার",
      "আলহামদুলিল্লাহ! আপনার ফোনে নোটিফিকেশন সঠিকভাবে কাজ করছে।",
      "rf-test-notification"
    );
    setStatusMsg(
      ok
        ? "টেস্ট নোটিফিকেশন পাঠানো হয়েছে ✓"
        : "নোটিফিকেশন পাঠানো যায়নি।"
    );
  }

  const Wrapper = embedded ? "div" : "section";

  return (
    <Wrapper className={embedded ? "p-4 sm:p-5" : "surface rounded-2xl p-5 sm:p-6"}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Bell className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-text sm:text-base">
              নামাজ রিমাইন্ডার
            </h2>
            <p className="mt-0.5 text-[12px] text-muted sm:text-[13px]">
              ফজর, নিষিদ্ধ সময়, ওয়াক্ত শেষের সতর্কতা ও রাতের ঘুমের স্মরণ
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={prefs.enabled}
          aria-label="নামাজ রিমাইন্ডার চালু বা বন্ধ করুন"
          onClick={handleMasterToggle}
          className={`inline-flex min-h-8 shrink-0 items-center rounded-full border px-3.5 text-[12px] font-semibold transition-colors ${
            prefs.enabled
              ? "border-accent bg-accent text-accent-ink"
              : "border-border-strong bg-surface-2 text-muted"
          }`}
        >
          {prefs.enabled ? "চালু" : "বন্ধ"}
        </button>
      </div>

      {prefs.enabled && (
        <>
          <div className="mt-3.5 space-y-1.5 border-t border-border/70 pt-3">
            {(
              [
                {
                  key: "fajrStart",
                  title: "ফজর ওয়াক্ত শুরু রিমাইন্ডার",
                  hint: "ফজর শুরু হলে মনে করিয়ে দেবে",
                },
                {
                  key: "forbiddenTime",
                  title: "নামাজের নিষিদ্ধ সময় সতর্কতা",
                  hint: "সূর্যোদয়, দ্বিপ্রহর ও সূর্যাস্তের নিষিদ্ধ সময় শুরু হলে জানাবে",
                },
                {
                  key: "endingSoon",
                  title: "ওয়াক্ত শেষ হওয়ার আগে সতর্কতা",
                  hint: "নামাজ বাকি থাকলে ২০ মিনিট আগে জানাবে",
                },
                {
                  key: "ishaSleep",
                  title: "রাতে ঘুমের রিমাইন্ডার (১০:৩০ PM)",
                  hint: "ফজরে ওঠার জন্য তাড়াতাড়ি ঘুমানোর স্মরণ",
                },
              ] as const
            ).map((item) => {
              const checked = prefs[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSubToggle(item.key)}
                  aria-pressed={checked}
                  className="flex w-full items-center gap-3 rounded-xl px-1 py-1.5 text-left transition-colors hover:bg-surface-2/60"
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-[1.5px] transition-colors ${
                      checked
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-border-strong bg-transparent text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-text">
                      {item.title}
                    </span>
                    <span className="block text-[12px] text-muted">
                      {item.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void handleTestNotification()}
            className="button button-secondary mt-3.5 w-full text-[13px]"
          >
            <BellRing className="h-4 w-4" aria-hidden="true" />
            টেস্ট নোটিফিকেশন পাঠান
          </button>
        </>
      )}

      {permission === "denied" && (
        <p className="mt-3 rounded-xl border border-warning/35 bg-warning-bg px-3.5 py-2.5 text-[12px] text-text">
          নোটিফিকেশন পারমিশন ব্লক করা আছে — ফোনের ব্রাউজার/অ্যাপ সেটিংস থেকে
          Notifications অনুমতি দিন।
        </p>
      )}

      {statusMsg && (
        <p role="status" className="mt-2.5 text-[13px] font-medium text-accent">
          {statusMsg}
        </p>
      )}
    </Wrapper>
  );
});
