"use client";

import { ChangeEvent, FormEvent, memo, useCallback, useRef, useState, useSyncExternalStore } from "react";
import { Download, FileSpreadsheet, ListPlus, Plus, Trash2, Upload } from "lucide-react";
import {
  CustomAmalItem,
  addCustomAmal,
  readCustomAmals,
  removeCustomAmal,
  restoreCustomAmalsBackup,
  serializeCustomAmalsBackup,
  subscribeCustomAmals,
} from "@/lib/customAmals";
import { readOfflineAnalyticsSnapshot } from "@/lib/offlineSnapshot";
import { toBanglaNumber } from "@/lib/scoring";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";

interface PersonalAmalsAndBackupProps {
  userId: string;
}

const EMPTY_LIST: CustomAmalItem[] = [];

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const PersonalAmalsAndBackup = memo(function PersonalAmalsAndBackup({
  userId,
}: PersonalAmalsAndBackupProps) {
  const getSnapshot = useCallback(() => readCustomAmals(userId), [userId]);
  const items = useSyncExternalStore(
    subscribeCustomAmals,
    getSnapshot,
    () => EMPTY_LIST
  );

  const [newTitle, setNewTitle] = useState("");
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    setFormMsg(null);
    if (!newTitle.trim()) {
      setFormMsg("আমলের নাম লিখুন।");
      return;
    }
    const ok = addCustomAmal(userId, newTitle);
    if (!ok) {
      setFormMsg("সর্বোচ্চ ১৫টি আমল যোগ করা যাবে।");
      return;
    }
    setNewTitle("");
  }

  async function handleExportMonthlyCsv() {
    setExportingCsv(true);
    setBackupMsg(null);
    try {
      let json: AnalyticsApiResponse | null = null;
      try {
        const res = await fetch("/api/analytics", { cache: "no-store" });
        if (res.ok) {
          json = (await res.json()) as AnalyticsApiResponse;
        }
      } catch {
        // Offline — fall back to the most recent cached monthly snapshot.
      }

      if (!json) {
        json = readOfflineAnalyticsSnapshot()?.data ?? null;
      }
      if (!json) {
        throw new Error(
          "ইন্টারনেট না থাকায় রিপোর্ট তৈরি করা যায়নি। আগে 'অগ্রগতি' পাতা খুলুন বা অনলাইনে আসুন।"
        );
      }

      const headers = [
        "Date",
        "Points45",
        "Percent",
        "CompletedWaqts",
        "Fajr",
        "Dhuhr",
        "Asr",
        "Maghrib",
        "Isha",
        "Quran",
        "Hadith",
        "Nafl",
      ];
      const rows = json.days.map((d) => {
        const detail = json.dayDetails?.[d.date];
        return [
          d.date,
          d.points,
          d.score,
          d.completedCount,
          detail?.statuses.fajr ?? "pending",
          detail?.statuses.dhuhr ?? "pending",
          detail?.statuses.asr ?? "pending",
          detail?.statuses.maghrib ?? "pending",
          detail?.statuses.isha ?? "pending",
          detail?.extras.quran_recitation ? "Yes" : "No",
          detail?.extras.hadith_reading ? "Yes" : "No",
          detail?.extras.nafl_prayer ? "Yes" : "No",
        ];
      });
      const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join(
        "\n"
      );
      triggerDownload(
        `rijalul-fazr-report-${json.month}.csv`,
        csv,
        "text/csv;charset=utf-8;"
      );
      setBackupMsg("মাসিক রিপোর্ট ডাউনলোড হয়েছে।");
    } catch (error) {
      setBackupMsg(
        error instanceof Error ? error.message : "ডাউনলোড ব্যর্থ হয়েছে।"
      );
    } finally {
      setExportingCsv(false);
    }
  }

  function handleDownloadJsonBackup() {
    const json = serializeCustomAmalsBackup(userId);
    triggerDownload(
      "rijalul-fazr-custom-amals.json",
      json,
      "application/json;charset=utf-8;"
    );
    setBackupMsg("ব্যক্তিগত আমলের ব্যাকআপ ডাউনলোড হয়েছে।");
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const added = restoreCustomAmalsBackup(
          userId,
          String(reader.result ?? "")
        );
        setBackupMsg(
          added > 0
            ? `${toBanglaNumber(added)}টি নতুন ব্যক্তিগত আমল পুনরুদ্ধার হয়েছে।`
            : "যোগ করার মতো নতুন কোনো আমল পাওয়া যায়নি।"
        );
      } catch (err) {
        setBackupMsg(
          err instanceof Error ? err.message : "ব্যাকআপ ফাইল পড়া যায়নি।"
        );
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="space-y-4">
      <section id="custom-amals" className="surface rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <ListPlus className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="section-title">আমার যোগ করা আমল</h2>
              <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                নিজের পছন্দের আমল যোগ করুন — ‘আজ’ ট্যাবে চেকলিস্ট হিসেবে দেখাবে
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-accent-soft px-3 py-1 text-[13px] font-semibold tabular-nums text-accent">
            {toBanglaNumber(items.length)}/১৫
          </span>
        </div>

        <form onSubmit={handleAdd} className="mt-4 flex gap-2">
          <label htmlFor="custom-amal-title" className="sr-only">
            নতুন আমলের নাম
          </label>
          <input
            id="custom-amal-title"
            type="text"
            value={newTitle}
            onChange={(e) => {
              setNewTitle(e.target.value);
              if (formMsg) setFormMsg(null);
            }}
            maxLength={60}
            placeholder="যেমন: দরূদ শরীফ, সদকা..."
            className="rf-input min-w-0 flex-1 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="button button-primary shrink-0 px-4 text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            যোগ করুন
          </button>
        </form>

        {formMsg && (
          <p role="alert" className="mt-2 text-[13px] font-medium text-danger">
            {formMsg}
          </p>
        )}

        {items.length > 0 ? (
          <ul className="mt-4 space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-surface-2/50 px-3.5 py-2"
              >
                <span className="min-w-0 truncate text-sm font-medium text-text">
                  {item.titleBn}
                </span>
                <button
                  type="button"
                  aria-label={`${item.titleBn} মুছে ফেলুন`}
                  onClick={() => removeCustomAmal(userId, item.id)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger-bg hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-border bg-surface-2/30 px-4 py-3 text-center text-[13px] text-muted">
            এখনো কোনো ব্যক্তিগত আমল যোগ করা হয়নি। উপরের ঘরে লিখে যোগ করুন।
          </p>
        )}
      </section>

      {/* Personal Report & Backup */}
      <section className="surface rounded-2xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="section-title">রিপোর্ট ও ব্যাকআপ</h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
              আপনার চলতি মাসের নামাজের রিপোর্ট ডাউনলোড করুন এবং ব্যক্তিগত আমলের
              তালিকা ব্যাকআপ রাখুন।
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            disabled={exportingCsv}
            onClick={() => void handleExportMonthlyCsv()}
            className="button border-accent-line bg-accent-soft px-3 py-2 text-[13px] font-semibold text-accent hover:opacity-90"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
            {exportingCsv ? "তৈরি হচ্ছে..." : "মাসিক রিপোর্ট"}
          </button>

          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="button button-secondary px-3 py-2 text-[13px] font-semibold"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            ব্যাকআপ ডাউনলোড
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="button button-secondary px-3 py-2 text-[13px] font-semibold"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            ব্যাকআপ ফিরিয়ে আনুন
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        {backupMsg && (
          <p role="status" className="mt-3 text-[13px] font-semibold text-accent">
            {backupMsg}
          </p>
        )}
      </section>
    </div>
  );
});
