import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAdminPdfReportHtml,
  buildPersonalPdfReportHtml,
  formatReportMonthLabel,
} from "../src/lib/pdfReport";
import type { AnalyticsApiResponse } from "../src/app/api/analytics/route";
import type { AdminOverviewResponse, AdminUserStat } from "../src/types/amal";

const sampleUser: AdminUserStat = {
  id: "u1",
  full_name: "Ahmad <script>alert(1)</script>",
  email: "ahmad@just.edu.bd",
  authProvider: "email",
  lastSignInAt: "2026-12-05T00:00:00Z",
  lastLogDate: "2026-12-05",
  gender: "male",
  role: "member",
  fajr_goal_days: 30,
  joined_at: "2026-11-20T00:00:00Z",
  todayCompletedCount: 5,
  todayPoints: 42,
  todayScore: 93,
  todayStatuses: {
    fajr: "ontime",
    dhuhr: "ontime",
    asr: "ontime",
    maghrib: "ontime",
    isha: "ontime",
  },
  todayWaqtPoints: { fajr: 20, dhuhr: 5, asr: 5, maghrib: 5, isha: 5 },
  todayExtras: { quran_recitation: true, hadith_reading: false, nafl_prayer: false },
  todayWitrDone: true,
  todayNote: "",
  monthLoggedDays: 5,
  monthFullDays: 4,
  monthTotalPoints: 200,
  monthAveragePoints: 40,
  monthAverageScore: 89,
  monthJamatCount: 18,
  monthWitrCount: 5,
  monthExtraCounts: { quran_recitation: 4, hadith_reading: 3, nafl_prayer: 2 },
  currentFajrStreak: 5,
  bestFajrStreak: 5,
  waqtCompletedCounts: { fajr: 5, dhuhr: 5, asr: 5, maghrib: 5, isha: 5 },
  waqtJamatCounts: { fajr: 5, dhuhr: 4, asr: 3, maghrib: 3, isha: 3 },
  recentLogs: [],
};

const sampleAdminOverview: AdminOverviewResponse = {
  month: "2026-12",
  todayStr: "2026-12-05",
  totalUsers: 1,
  maleCount: 1,
  femaleCount: 0,
  activeTodayCount: 1,
  fajrDoneTodayCount: 1,
  averageMonthPoints: 40,
  averageMonthScore: 89,
  totalMonthFullDays: 4,
  orgWaqtStats: [
    {
      key: "fajr",
      labelBn: "ফজর",
      totalDays: 5,
      completedDays: 5,
      jamatDays: 5,
      completionPercent: 100,
      jamatPercent: 100,
    },
  ],
  orgExtraStats: [
    {
      key: "quran_recitation",
      labelBn: "কুরআন তিলাওয়াত",
      subtitleBn: "প্রতিদিন ২ পয়েন্ট",
      completedDays: 4,
      totalDays: 5,
      percent: 80,
    },
  ],
  users: [sampleUser],
};

const sampleAnalytics: AnalyticsApiResponse = {
  month: "2026-12",
  todayStr: "2026-12-05",
  gender: "male",
  monthlyAveragePoints: 40,
  monthlyAveragePercent: 89,
  monthlyTotalPoints: 200,
  monthlyQazaCount: 1,
  fullDaysCount: 4,
  currentFajrStreak: 5,
  bestFajrStreak: 5,
  loggedDaysCount: 5,
  fajrGoalDays: 30,
  fajrCompletedInWindow: 5,
  days: [
    {
      date: "2026-12-05",
      completedCount: 5,
      points: 42,
      score: 93,
      fajrDone: true,
    },
  ],
  waqtStats: [
    {
      key: "fajr",
      labelBn: "ফজর",
      totalDays: 5,
      completedDays: 5,
      jamatDays: 5,
      ontimeDays: 5,
      completionPercent: 100,
      jamatPercent: 100,
      ontimePercent: 100,
    },
  ],
  categoryStats: [
    {
      key: "salah",
      labelBn: "৫ ওয়াক্ত নামাজ",
      subtitleBn: "মোট ৪০ পয়েন্টের মধ্যে",
      averagePoints: 36,
      maxPoints: 40,
      completedDays: 5,
      totalDays: 5,
      percent: 90,
    },
  ],
  dayDetails: {
    "2026-12-05": {
      date: "2026-12-05",
      points: 42,
      score: 93,
      completedCount: 5,
      statuses: {
        fajr: "ontime",
        dhuhr: "ontime",
        asr: "ontime",
        maghrib: "ontime",
        isha: "ontime",
      },
      extras: {
        quran_recitation: true,
        hadith_reading: false,
        nafl_prayer: false,
      },
    },
  },
};

test("formatReportMonthLabel formats month in Bangla and English", () => {
  assert.equal(formatReportMonthLabel("2026-12", "en"), "December 2026");
  assert.match(formatReportMonthLabel("2026-12", "bn"), /২০২৬/);
});

test("buildAdminPdfReportHtml renders club branding, language modes, and escapes HTML", () => {
  const bnHtml = buildAdminPdfReportHtml({
    data: sampleAdminOverview,
    users: [sampleUser],
    lang: "bn",
    origin: "https://example.com",
  });
  assert.match(bnHtml, /<html lang="bn">/);
  assert.match(bnHtml, /JUST Islamic Knowledge Seekers' Society \(JUST IKSS\)/);
  assert.match(bnHtml, /https:\/\/example\.com\/images\/ikss\/ikss-logo\.jpg/);
  assert.match(bnHtml, /মাসিক প্রশাসনিক রিপোর্ট/);
  assert.doesNotMatch(bnHtml, /<script>alert\(1\)<\/script>/);
  assert.match(bnHtml, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const enHtml = buildAdminPdfReportHtml({
    data: sampleAdminOverview,
    users: [sampleUser],
    lang: "en",
  });
  assert.match(enHtml, /<html lang="en">/);
  assert.match(enHtml, /Rijalul-Fazr — Monthly Admin Report/);
  assert.match(enHtml, /Member Performance Directory/);
});

test("buildPersonalPdfReportHtml renders personal report in Bangla and English", () => {
  const bnHtml = buildPersonalPdfReportHtml({
    data: sampleAnalytics,
    lang: "bn",
    userName: "তারিকুল ইসলাম",
  });
  assert.match(bnHtml, /ব্যক্তিগত আমল রিপোর্ট/);
  assert.match(bnHtml, /তারিকুল ইসলাম/);
  assert.match(bnHtml, /কুরআন/);

  const enHtml = buildPersonalPdfReportHtml({
    data: sampleAnalytics,
    lang: "en",
    userName: "Tariqul <Islam>",
  });
  assert.match(enHtml, /Personal Muhasabah Report/);
  assert.match(enHtml, /Tariqul &lt;Islam&gt;/);
  assert.match(enHtml, /Daily Muhasabah Log/);
});
