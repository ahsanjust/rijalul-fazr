import {
  formatBanglaMonthYear,
  toBanglaNumber,
} from "@/lib/scoring";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import type {
  AdminOverviewResponse,
  AdminUserStat,
  MAX_DAILY_POINTS,
} from "@/types/amal";

export type ReportLanguage = "bn" | "en";

const REPORT_LANG_KEY = "rf_report_lang";
const CLUB_LOGO_PATH = "/images/ikss/ikss-logo.jpg";

export function getSavedReportLanguage(): ReportLanguage {
  if (typeof window === "undefined") return "bn";
  try {
    const val = window.localStorage.getItem(REPORT_LANG_KEY);
    return val === "en" ? "en" : "bn";
  } catch {
    return "bn";
  }
}

export function saveReportLanguage(lang: ReportLanguage): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REPORT_LANG_KEY, lang);
  } catch {
    // Ignore storage errors in private browsing.
  }
}

function escapeHtml(value: unknown): string {
  const str = String(value ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtNum(value: number | string, lang: ReportLanguage): string {
  return lang === "bn" ? toBanglaNumber(value) : String(value);
}

const EN_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatReportMonthLabel(
  monthStr: string,
  lang: ReportLanguage
): string {
  if (lang === "bn") return formatBanglaMonthYear(monthStr);
  const [y, m] = monthStr.split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) return monthStr;
  return `${EN_MONTHS[m - 1]} ${y}`;
}

function formatGeneratedAt(lang: ReportLanguage): string {
  const now = new Date();
  try {
    return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 16).replace("T", " ");
  }
}

const WAQT_EN_LABELS: Record<string, string> = {
  fajr: "Fajr",
  dhuhr: "Dhuhr",
  asr: "Asr",
  maghrib: "Maghrib",
  isha: "Isha",
};

const CATEGORY_EN_LABELS: Record<string, string> = {
  salah: "5 Waqt Salah",
  fajr: "Fajr (Campaign)",
  quran_recitation: "Quran Recitation",
  hadith_reading: "Hadith Reading",
  nafl_prayer: "Nafl Prayer",
};

function resolveAssetUrl(path: string, origin?: string): string {
  if (origin) return `${origin.replace(/\/$/, "")}${path}`;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${path}`;
  }
  return path;
}

function wrapReportDocument(params: {
  title: string;
  lang: ReportLanguage;
  bodyHtml: string;
}): string {
  const { title, lang, bodyHtml } = params;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4;
      margin: 12mm 12mm 14mm 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #18211b;
      font-family: "Hind Siliguri", system-ui, -apple-system, sans-serif;
      font-size: 11.5px;
      line-height: 1.45;
    }
    .report-shell {
      width: 100%;
    }
    .club-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      border-bottom: 2px solid #176049;
      padding-bottom: 12px;
      margin-bottom: 14px;
    }
    .club-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .club-logo {
      width: 52px;
      height: 52px;
      border-radius: 10px;
      object-fit: cover;
      border: 1px solid #dee2dc;
      flex-shrink: 0;
    }
    .club-eyebrow {
      margin: 0;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #176049;
    }
    .club-title {
      margin: 2px 0 0;
      font-size: 19px;
      font-weight: 700;
      color: #18211b;
      line-height: 1.2;
    }
    .club-subtitle {
      margin: 2px 0 0;
      font-size: 11px;
      color: #5e675f;
    }
    .report-meta {
      text-align: right;
      font-size: 10.5px;
      color: #5e675f;
      flex-shrink: 0;
    }
    .report-badge {
      display: inline-block;
      background: #e5efea;
      color: #176049;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10.5px;
      margin-bottom: 4px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 14px;
    }
    .kpi-card {
      background: #f7f7f4;
      border: 1px solid #dee2dc;
      border-left: 3px solid #176049;
      border-radius: 6px;
      padding: 8px 10px;
      break-inside: avoid;
    }
    .kpi-label {
      font-size: 10px;
      color: #5e675f;
      margin: 0;
    }
    .kpi-value {
      font-size: 16px;
      font-weight: 700;
      color: #18211b;
      margin: 2px 0 0;
      font-variant-numeric: tabular-nums;
    }
    .kpi-sub {
      font-size: 9.5px;
      color: #5e675f;
      margin: 1px 0 0;
    }
    .section-title {
      font-size: 13px;
      font-weight: 700;
      color: #176049;
      margin: 14px 0 6px;
      padding-bottom: 3px;
      border-bottom: 1px solid #dee2dc;
      break-after: avoid;
    }
    .two-col {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 10px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
      font-size: 10.5px;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
    }
    th {
      background: #f1f3ef;
      color: #18211b;
      font-weight: 600;
      text-align: left;
      padding: 6px 7px;
      border-top: 1px solid #dee2dc;
      border-bottom: 1.5px solid #176049;
      white-space: nowrap;
    }
    td {
      padding: 5px 7px;
      border-bottom: 1px solid #ecefe9;
      vertical-align: top;
      font-variant-numeric: tabular-nums;
    }
    tbody tr:nth-child(even) {
      background: #fafbf9;
    }
    .num {
      text-align: right;
      white-space: nowrap;
    }
    .pill {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 600;
      background: #e5efea;
      color: #176049;
    }
    .report-footer {
      margin-top: 16px;
      padding-top: 8px;
      border-top: 1px solid #dee2dc;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9.5px;
      color: #5e675f;
      break-inside: avoid;
    }
  </style>
</head>
<body>
  <div class="report-shell">
    ${bodyHtml}
  </div>
</body>
</html>`;
}

export function buildAdminPdfReportHtml(params: {
  data: AdminOverviewResponse;
  users: AdminUserStat[];
  lang: ReportLanguage;
  filterLabel?: string;
  origin?: string;
}): string {
  const { data, users, lang, filterLabel, origin } = params;
  const isBn = lang === "bn";
  const monthLabel = formatReportMonthLabel(data.month, lang);
  const logoUrl = resolveAssetUrl(CLUB_LOGO_PATH, origin);
  const generatedAt = formatGeneratedAt(lang);

  const title = isBn
    ? `রিজালুল-ফজর অ্যাডমিন রিপোর্ট — ${monthLabel}`
    : `Rijalul-Fazr Admin Report — ${monthLabel}`;

  const memberRowsHtml = users
    .map((u, idx) => {
      const genderLabel =
        u.gender === "female"
          ? isBn
            ? "বোন"
            : "Female"
          : isBn
            ? "ভাই"
            : "Male";
      return `<tr>
        <td class="num">${fmtNum(idx + 1, lang)}</td>
        <td>
          <strong>${escapeHtml(u.full_name || (isBn ? "নামহীন" : "Unnamed"))}</strong>
          ${u.email ? `<div style="font-size:9px;color:#5e675f;">${escapeHtml(u.email)}</div>` : ""}
        </td>
        <td>${escapeHtml(genderLabel)}</td>
        <td class="num">${fmtNum(u.todayPoints, lang)}/${fmtNum(45, lang)} (${fmtNum(u.todayScore, lang)}%)</td>
        <td class="num">${fmtNum(u.monthLoggedDays, lang)}</td>
        <td class="num">${fmtNum(u.monthFullDays, lang)}</td>
        <td class="num">${fmtNum(u.currentFajrStreak, lang)} / ${fmtNum(u.bestFajrStreak, lang)}</td>
        <td class="num"><strong>${fmtNum(u.monthTotalPoints ?? 0, lang)}</strong></td>
        <td class="num">${fmtNum(u.monthAveragePoints, lang)} (${fmtNum(u.monthAverageScore, lang)}%)</td>
      </tr>`;
    })
    .join("");

  const waqtRowsHtml = data.orgWaqtStats
    .map((w) => {
      const label = isBn ? w.labelBn : (WAQT_EN_LABELS[w.key] ?? w.labelBn);
      return `<tr>
        <td><strong>${escapeHtml(label)}</strong></td>
        <td class="num">${fmtNum(w.completedDays, lang)}</td>
        <td class="num">${fmtNum(w.jamatDays, lang)}</td>
        <td class="num"><span class="pill">${fmtNum(w.completionPercent, lang)}%</span></td>
      </tr>`;
    })
    .join("");

  const extraRowsHtml = data.orgExtraStats
    .map((ex) => {
      const label = isBn
        ? ex.labelBn
        : (CATEGORY_EN_LABELS[ex.key] ?? ex.labelBn);
      return `<tr>
        <td><strong>${escapeHtml(label)}</strong></td>
        <td class="num">${fmtNum(ex.completedDays, lang)}</td>
        <td class="num"><span class="pill">${fmtNum(ex.percent, lang)}%</span></td>
      </tr>`;
    })
    .join("");

  const bodyHtml = `
    <header class="club-header">
      <div class="club-brand">
        <img class="club-logo" src="${escapeHtml(logoUrl)}" alt="JUST IKSS Logo" />
        <div>
          <p class="club-eyebrow">JUST Islamic Knowledge Seekers' Society (JUST IKSS)</p>
          <h1 class="club-title">${isBn ? "রিজালুল-ফজর — মাসিক প্রশাসনিক রিপোর্ট" : "Rijalul-Fazr — Monthly Admin Report"}</h1>
          <p class="club-subtitle">${isBn ? "৫ ওয়াক্ত নামাজ ও দৈনিক মুহাসাবাহ ক্যাম্পেইন" : "5-Waqt Prayer & Daily Muhasabah Campaign"}${filterLabel ? ` · ${escapeHtml(filterLabel)}` : ""}</p>
        </div>
      </div>
      <div class="report-meta">
        <span class="report-badge">${escapeHtml(monthLabel)}</span>
        <div>${isBn ? "তারিখ" : "Date"}: ${escapeHtml(data.todayStr)}</div>
        <div>${isBn ? "তৈরি" : "Generated"}: ${escapeHtml(generatedAt)}</div>
      </div>
    </header>

    <section class="kpi-grid">
      <div class="kpi-card">
        <p class="kpi-label">${isBn ? "মোট সদস্য" : "Total Members"}</p>
        <p class="kpi-value">${fmtNum(data.totalUsers, lang)}</p>
        <p class="kpi-sub">${isBn ? `ভাই ${fmtNum(data.maleCount, lang)} · বোন ${fmtNum(data.femaleCount, lang)}` : `Male ${fmtNum(data.maleCount, lang)} · Female ${fmtNum(data.femaleCount, lang)}`}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">${isBn ? "আজকে সক্রিয় ও ফজর" : "Active & Fajr Today"}</p>
        <p class="kpi-value">${fmtNum(data.activeTodayCount, lang)} / ${fmtNum(data.fajrDoneTodayCount, lang)}</p>
        <p class="kpi-sub">${isBn ? "আজকের লগ ও ফজর আদায়" : "Logged today / Fajr done"}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">${isBn ? "মাসিক গড় পয়েন্ট" : "Monthly Avg Score"}</p>
        <p class="kpi-value">${fmtNum(data.averageMonthPoints, lang)} / ${fmtNum(45, lang)}</p>
        <p class="kpi-sub">${fmtNum(data.averageMonthScore, lang)}% ${isBn ? "গড় স্কোর" : "average"}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">${isBn ? "৫/৫ ওয়াক্ত পূর্ণ দিন" : "Full 5/5 Waqt Days"}</p>
        <p class="kpi-value">${fmtNum(data.totalMonthFullDays, lang)}</p>
        <p class="kpi-sub">${isBn ? `তালিকায় প্রদর্শিত: ${fmtNum(users.length, lang)} জন` : `Listed: ${fmtNum(users.length, lang)} members`}</p>
      </div>
    </section>

    <div class="two-col">
      <div>
        <h2 class="section-title">${isBn ? "সংগঠন-ভিত্তিক ওয়াক্ত পরিসংখ্যান" : "Organization Waqt Breakdown"}</h2>
        <table>
          <thead>
            <tr>
              <th>${isBn ? "ওয়াক্ত" : "Waqt"}</th>
              <th class="num">${isBn ? "আদায় (দিন)" : "Done (Days)"}</th>
              <th class="num">${isBn ? "জামাত" : "Jamat"}</th>
              <th class="num">${isBn ? "হার" : "Rate"}</th>
            </tr>
          </thead>
          <tbody>${waqtRowsHtml}</tbody>
        </table>
      </div>
      <div>
        <h2 class="section-title">${isBn ? "অতিরিক্ত আমল পরিসংখ্যান" : "Extra Amals Breakdown"}</h2>
        <table>
          <thead>
            <tr>
              <th>${isBn ? "আমল" : "Amal"}</th>
              <th class="num">${isBn ? "মোট দিন" : "Total Days"}</th>
              <th class="num">${isBn ? "হার" : "Rate"}</th>
            </tr>
          </thead>
          <tbody>${extraRowsHtml}</tbody>
        </table>
      </div>
    </div>

    <h2 class="section-title">${isBn ? `সদস্যদের বিস্তারিত তালিকা (${fmtNum(users.length, lang)} জন)` : `Member Performance Directory (${fmtNum(users.length, lang)})`}</h2>
    <table>
      <thead>
        <tr>
          <th class="num">#</th>
          <th>${isBn ? "নাম ও ইমেইল" : "Name & Email"}</th>
          <th>${isBn ? "ধরণ" : "Gender"}</th>
          <th class="num">${isBn ? "আজকের পয়েন্ট" : "Today"}</th>
          <th class="num">${isBn ? "লগ দিন" : "Logged"}</th>
          <th class="num">${isBn ? "পূর্ণ দিন" : "Full 5/5"}</th>
          <th class="num">${isBn ? "ফজর স্ট্রিক" : "Streak (Cur/Best)"}</th>
          <th class="num">${isBn ? "মাসিক মোট" : "Month Total"}</th>
          <th class="num">${isBn ? "মাসিক গড়" : "Month Avg"}</th>
        </tr>
      </thead>
      <tbody>${memberRowsHtml}</tbody>
    </table>

    <footer class="report-footer">
      <span>JUST Islamic Knowledge Seekers' Society (JUST IKSS) · ${isBn ? "রিজালুল-ফজর ক্যাম্পেইন" : "Rijalul-Fazr Campaign"}</span>
      <span>${isBn ? "সর্বোচ্চ দৈনিক পয়েন্ট: ৪৫" : "Max Daily Points: 45"}</span>
    </footer>
  `;

  return wrapReportDocument({ title, lang, bodyHtml });
}

export function buildPersonalPdfReportHtml(params: {
  data: AnalyticsApiResponse;
  lang: ReportLanguage;
  userName?: string;
  origin?: string;
}): string {
  const { data, lang, userName, origin } = params;
  const isBn = lang === "bn";
  const monthLabel = formatReportMonthLabel(data.month, lang);
  const logoUrl = resolveAssetUrl(CLUB_LOGO_PATH, origin);
  const generatedAt = formatGeneratedAt(lang);
  const displayName = userName?.trim() || (isBn ? "ক্যাম্পেইন সদস্য" : "Campaign Member");

  const title = isBn
    ? `ব্যক্তিগত আমল রিপোর্ট — ${monthLabel}`
    : `Personal Muhasabah Report — ${monthLabel}`;

  const waqtRowsHtml = data.waqtStats
    .map((w) => {
      const label = isBn ? w.labelBn : (WAQT_EN_LABELS[w.key] ?? w.labelBn);
      return `<tr>
        <td><strong>${escapeHtml(label)}</strong></td>
        <td class="num">${fmtNum(w.completedDays, lang)} / ${fmtNum(w.totalDays, lang)}</td>
        <td class="num">${fmtNum(w.jamatDays, lang)}</td>
        <td class="num">${fmtNum(w.ontimeDays ?? 0, lang)}</td>
        <td class="num"><span class="pill">${fmtNum(w.completionPercent, lang)}%</span></td>
      </tr>`;
    })
    .join("");

  const categoryRowsHtml = data.categoryStats
    .map((c) => {
      const label = isBn ? c.labelBn : (CATEGORY_EN_LABELS[c.key] ?? c.labelBn);
      const metric =
        typeof c.averagePoints === "number" && typeof c.maxPoints === "number"
          ? `${fmtNum(c.averagePoints, lang)} / ${fmtNum(c.maxPoints, lang)}`
          : `${fmtNum(c.completedDays, lang)} / ${fmtNum(c.totalDays, lang)} ${isBn ? "দিন" : "days"}`;
      return `<tr>
        <td><strong>${escapeHtml(label)}</strong></td>
        <td class="num">${metric}</td>
        <td class="num"><span class="pill">${fmtNum(c.percent, lang)}%</span></td>
      </tr>`;
    })
    .join("");

  const loggedDays = data.days.filter((d) => {
    const detail = data.dayDetails?.[d.date];
    return (
      d.completedCount > 0 ||
      d.points > 0 ||
      Boolean(
        detail &&
          (detail.extras.quran_recitation ||
            detail.extras.hadith_reading ||
            detail.extras.nafl_prayer)
      )
    );
  });

  const dayRowsHtml =
    loggedDays.length === 0
      ? `<tr><td colspan="6" style="text-align:center;color:#5e675f;padding:12px;">${isBn ? "এই মাসে এখনো কোনো আমল সংরক্ষিত হয়নি।" : "No logs recorded for this month yet."}</td></tr>`
      : loggedDays
          .map((d) => {
            const detail = data.dayDetails?.[d.date];
            const extras: string[] = [];
            if (detail?.extras.quran_recitation)
              extras.push(isBn ? "কুরআন" : "Quran");
            if (detail?.extras.hadith_reading)
              extras.push(isBn ? "হাদিস" : "Hadith");
            if (detail?.extras.nafl_prayer)
              extras.push(isBn ? "নফল" : "Nafl");
            return `<tr>
              <td><strong>${escapeHtml(d.date)}</strong></td>
              <td class="num">${fmtNum(d.completedCount, lang)} / ${fmtNum(5, lang)}</td>
              <td>${d.fajrDone ? (isBn ? "হ্যাঁ" : "Yes") : (isBn ? "না" : "No")}</td>
              <td>${extras.length > 0 ? escapeHtml(extras.join(", ")) : "—"}</td>
              <td class="num"><strong>${fmtNum(d.points, lang)} / ${fmtNum(45, lang)}</strong></td>
              <td class="num">${fmtNum(d.score, lang)}%</td>
            </tr>`;
          })
          .join("");

  const bodyHtml = `
    <header class="club-header">
      <div class="club-brand">
        <img class="club-logo" src="${escapeHtml(logoUrl)}" alt="JUST IKSS Logo" />
        <div>
          <p class="club-eyebrow">JUST Islamic Knowledge Seekers' Society (JUST IKSS)</p>
          <h1 class="club-title">${isBn ? "রিজালুল-ফজর — ব্যক্তিগত আমল রিপোর্ট" : "Rijalul-Fazr — Personal Muhasabah Report"}</h1>
          <p class="club-subtitle">${isBn ? "সদস্য" : "Member"}: <strong>${escapeHtml(displayName)}</strong> · ${isBn ? `লক্ষ্য: ${fmtNum(data.fajrGoalDays, lang)} দিন` : `Goal: ${fmtNum(data.fajrGoalDays, lang)} days`}</p>
        </div>
      </div>
      <div class="report-meta">
        <span class="report-badge">${escapeHtml(monthLabel)}</span>
        <div>${isBn ? "আজ" : "As of"}: ${escapeHtml(data.todayStr)}</div>
        <div>${isBn ? "তৈরি" : "Generated"}: ${escapeHtml(generatedAt)}</div>
      </div>
    </header>

    <section class="kpi-grid">
      <div class="kpi-card">
        <p class="kpi-label">${isBn ? "মাসিক গড় স্কোর" : "Monthly Average"}</p>
        <p class="kpi-value">${fmtNum(data.monthlyAveragePoints, lang)} / ${fmtNum(45, lang)}</p>
        <p class="kpi-sub">${fmtNum(data.monthlyAveragePercent, lang)}% · ${isBn ? `মোট ${fmtNum(data.monthlyTotalPoints ?? 0, lang)} পয়েন্ট` : `Total ${fmtNum(data.monthlyTotalPoints ?? 0, lang)} pts`}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">${isBn ? "ফজর স্ট্রিক" : "Fajr Streak"}</p>
        <p class="kpi-value">${fmtNum(data.currentFajrStreak, lang)} ${isBn ? "দিন" : "days"}</p>
        <p class="kpi-sub">${isBn ? `সর্বোচ্চ: ${fmtNum(data.bestFajrStreak, lang)} দিন` : `Best: ${fmtNum(data.bestFajrStreak, lang)} days`}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">${isBn ? "লগ ও পূর্ণ দিন" : "Logged & Full Days"}</p>
        <p class="kpi-value">${fmtNum(data.loggedDaysCount, lang)} / ${fmtNum(data.fullDaysCount, lang)}</p>
        <p class="kpi-sub">${isBn ? "মোট লগ / ৫ ওয়াক্ত পূর্ণ দিন" : "Logged / Full 5-waqt days"}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">${isBn ? "কাজা নামাজ" : "Qaza Count"}</p>
        <p class="kpi-value">${fmtNum(data.monthlyQazaCount ?? 0, lang)}</p>
        <p class="kpi-sub">${isBn ? "এই মাসে কাজা ওয়াক্ত" : "Qaza waqts this month"}</p>
      </div>
    </section>

    <div class="two-col">
      <div>
        <h2 class="section-title">${isBn ? "৫ ওয়াক্ত নামাজের হিসাব" : "5-Waqt Prayer Breakdown"}</h2>
        <table>
          <thead>
            <tr>
              <th>${isBn ? "ওয়াক্ত" : "Waqt"}</th>
              <th class="num">${isBn ? "আদায়" : "Done"}</th>
              <th class="num">${isBn ? "জামাত" : "Jamat"}</th>
              <th class="num">${isBn ? "সময়মতো" : "On-time"}</th>
              <th class="num">${isBn ? "হার" : "Rate"}</th>
            </tr>
          </thead>
          <tbody>${waqtRowsHtml}</tbody>
        </table>
      </div>
      <div>
        <h2 class="section-title">${isBn ? "বিভাগভিত্তিক অগ্রগতি" : "Category Breakdown"}</h2>
        <table>
          <thead>
            <tr>
              <th>${isBn ? "বিভাগ" : "Category"}</th>
              <th class="num">${isBn ? "অর্জন" : "Progress"}</th>
              <th class="num">${isBn ? "হার" : "Rate"}</th>
            </tr>
          </thead>
          <tbody>${categoryRowsHtml}</tbody>
        </table>
      </div>
    </div>

    <h2 class="section-title">${isBn ? "দৈনিক আমল তালিকা" : "Daily Muhasabah Log"}</h2>
    <table>
      <thead>
        <tr>
          <th>${isBn ? "তারিখ" : "Date"}</th>
          <th class="num">${isBn ? "ওয়াক্ত" : "Waqts"}</th>
          <th>${isBn ? "ফজর" : "Fajr"}</th>
          <th>${isBn ? "অতিরিক্ত আমল" : "Extra Amals"}</th>
          <th class="num">${isBn ? "পয়েন্ট" : "Points"}</th>
          <th class="num">${isBn ? "স্কোর" : "Score"}</th>
        </tr>
      </thead>
      <tbody>${dayRowsHtml}</tbody>
    </table>

    <footer class="report-footer">
      <span>JUST Islamic Knowledge Seekers' Society (JUST IKSS) · ${isBn ? "রিজালুল-ফজর ক্যাম্পেইন" : "Rijalul-Fazr Campaign"}</span>
      <span>${isBn ? "দৈনিক সর্বোচ্চ ৪৫ পয়েন্ট" : `Max ${MAX_DAILY_POINTS_LABEL} Points / Day`}</span>
    </footer>
  `;

  return wrapReportDocument({ title, lang, bodyHtml });
}

const MAX_DAILY_POINTS_LABEL: typeof MAX_DAILY_POINTS = 45;

/**
 * Renders the HTML report inside a hidden iframe, waits for fonts & images,
 * and triggers the browser's native Save-as-PDF / Print dialog cleanly.
 */
export function printReportHtml(html: string, documentTitle: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      iframe.remove();
    }, 1000);
  };

  const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    cleanup();
    return;
  }

  const prevTitle = document.title;
  doc.open();
  doc.write(html);
  doc.close();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      document.title = documentTitle;
      win.focus();
      win.print();
    } finally {
      setTimeout(() => {
        document.title = prevTitle;
        cleanup();
      }, 300);
    }
  };

  const waitForAssetsAndPrint = async () => {
    try {
      if (doc.fonts?.ready) {
        await Promise.race([
          doc.fonts.ready,
          new Promise((r) => setTimeout(r, 1500)),
        ]);
      }
      const imgs = Array.from(doc.images);
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.addEventListener("load", () => resolve(), { once: true });
                img.addEventListener("error", () => resolve(), { once: true });
                setTimeout(resolve, 1200);
              })
        )
      );
    } catch {
      // Fall through to print even if font/image wait times out.
    }
    triggerPrint();
  };

  setTimeout(() => {
    void waitForAssetsAndPrint();
  }, 50);
}
