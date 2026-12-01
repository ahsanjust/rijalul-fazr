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
      setFormMsg("সর্বোচ্চ ১৫টি অনন্য আমল যোগ করা যাবে।");
      return;
    }
    setNewTitle("");
  }

  async function handleExportMonthlyCsv() {
    setExportingCsv(true);
    setBackupMsg(null);
    try {
      const res = await fetch("/api/analytics", { cache: "no-store" });
      if (!res.ok) throw new Error("রিপোর্ট তৈরি করা যায়নি।");
      const json = (await res.json()) as AnalyticsApiResponse;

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
            ? `${toBanglaNumber(added)}টি নতুন ব্যক্তিগত আমল রিস্টোর হয়েছে।`
            : "নতুন কোনো আমল যোগ করার ছিল না।"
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
    <>
      {/* Custom Amals Manager matching Muslim Bangla Me tab */}
      <section id="custom-amals" className="mb-card p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
              <ListPlus className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#1a241d]">
                আমার যোগ করা আমল
              </h2>
              <p className="text-[11px] text-[#667068]">
                নিজের পছন্দের আমল যোগ করুন — আজ ট্যাবে চেকলিস্ট হিসেবে দেখাবে
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#e7f3ec] px-2.5 py-0.5 text-[11px] font-bold text-[#0e5b3a]">
            {toBanglaNumber(items.length)}/১৫
          </span>
        </div>

        <form onSubmit={handleAdd} className="mt-3.5 flex gap-2">
          <label htmlFor="custom-amal-title" className="sr-only">নতুন আমলের নাম</label>
          <input
            id="custom-amal-title"
            type="text"
            value={newTitle}
            onChange={(e) => {
              setNewTitle(e.target.value);
              if (formMsg) setFormMsg(null);
            }}
            maxLength={60}
            placeholder="যেমন: দরূদ শরীফ ১০০ বার বা সদকা..."
            className="min-w-0 flex-1 rounded-xl border border-[#e8e3d7] bg-[#faf8f3] px-3 py-2 text-xs text-[#1a241d] transition-colors focus:border-[#0e5b3a] focus:bg-white"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0e5b3a] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0b492e] active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            যোগ করুন
          </button>
        </form>

        {formMsg && (
          <p role="alert" className="mt-2 text-[11px] font-medium text-red-600">
            {formMsg}
          </p>
        )}

        {items.length > 0 && (
          <ul className="mt-3 space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#ebe6da] bg-[#faf8f3] px-3 py-2"
              >
                <span className="min-w-0 truncate text-xs font-semibold text-[#1a241d]">
                  {item.titleBn}
                </span>
                <button
                  type="button"
                  aria-label={`${item.titleBn} মুছে ফেলুন`}
                  onClick={() => removeCustomAmal(userId, item.id)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#667068] transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Personal Report & Backup */}
      <section className="mb-card p-5">
        <h2 className="text-sm font-bold text-[#1a241d]">
          রিপোর্ট ও ব্যাকআপ
        </h2>
        <p className="mt-1 text-xs text-[#667068]">
          আপনার চলতি মাসের নামাজের রিপোর্ট ডাউনলোড করুন এবং ব্যক্তিগত আমলের
          তালিকা সংরক্ষণ বা পুনরুদ্ধার করুন।
        </p>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <button
            type="button"
            disabled={exportingCsv}
            onClick={() => void handleExportMonthlyCsv()}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#d8ebdf] bg-[#e7f3ec] px-3 py-2 text-xs font-semibold text-[#0e5b3a] transition-colors hover:bg-[#d7ecdf] disabled:opacity-60"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {exportingCsv ? "তৈরি হচ্ছে..." : "মাসিক রিপোর্ট"}
          </button>

          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#e8e3d7] bg-[#faf8f3] px-3 py-2 text-xs font-semibold text-[#1a241d] transition-colors hover:border-[#0e5b3a]/40"
          >
            <Download className="h-3.5 w-3.5" />
            তালিকা সংরক্ষণ
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#e8e3d7] bg-[#faf8f3] px-3 py-2 text-xs font-semibold text-[#1a241d] transition-colors hover:border-[#0e5b3a]/40"
          >
            <Upload className="h-3.5 w-3.5" />
            পুনরুদ্ধার করুন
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
          <p role="status" className="mt-2.5 text-[11px] font-semibold text-[#0e5b3a]">
            {backupMsg}
          </p>
        )}
      </section>
    </>
  );
});
