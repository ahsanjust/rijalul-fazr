import { jsPDF } from "jspdf";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import {
  formatBanglaDateHeader,
  formatBanglaMonthYear,
  toBanglaNumber,
} from "@/lib/scoring";
import {
  type AdminOverviewResponse,
  type AdminUserStat,
  MAX_DAILY_POINTS,
  PRAYER_METADATA,
  type PrayerStatus,
} from "@/types/amal";

export type ReportLanguage = "bn" | "en";

const REPORT_LANG_KEY = "rf_report_lang";
const CLUB_LOGO_PATH = "/images/ikss/ikss-logo.jpg";

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 68;
const MARGIN_TOP = 64;
const MARGIN_BOTTOM = 76;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const FONT_FAMILY =
  '"Hind Siliguri", "Noto Sans Bengali", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

const COLORS = {
  bg: "#ffffff",
  surface: "#f8fafc",
  surfaceAlt: "#f1f5f9",
  emeraldDark: "#064e3b",
  emerald: "#059669",
  emeraldSoft: "#ecfdf5",
  emeraldBorder: "#a7f3d0",
  amber: "#b45309",
  text: "#0f172a",
  muted: "#475569",
  subtle: "#94a3b8",
  border: "#cbd5e1",
  borderLight: "#e2e8f0",
  white: "#ffffff",
};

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

const EN_SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WAQT_EN_LABELS: Record<string, string> = {
  fajr: "Fajr",
  dhuhr: "Dhuhr",
  asr: "Asr",
  maghrib: "Maghrib",
  isha: "Isha",
};

export function getSavedReportLanguage(): ReportLanguage {
  if (typeof window === "undefined") return "bn";
  try {
    return window.localStorage.getItem(REPORT_LANG_KEY) === "en" ? "en" : "bn";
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

export function formatReportMonthLabel(
  monthStr: string,
  lang: ReportLanguage
): string {
  if (lang === "bn") return formatBanglaMonthYear(monthStr);
  const [y, m] = monthStr.split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) return monthStr;
  return `${EN_MONTHS[m - 1]} ${y}`;
}

export function formatPdfPrayerStatus(
  status: PrayerStatus | undefined,
  lang: ReportLanguage = "bn"
): { text: string; color: string } {
  const isBn = lang === "bn";
  if (status === "ontime") {
    return { text: isBn ? "সময়মতো" : "On time", color: COLORS.emerald };
  }
  if (status === "late") {
    return { text: isBn ? "দেরিতে" : "Late", color: COLORS.amber };
  }
  if (status === "qaza") {
    return { text: isBn ? "কাজা" : "Qaza", color: COLORS.amber };
  }
  if (status === "excused") {
    return { text: isBn ? "ওজর" : "Excused", color: COLORS.emeraldDark };
  }
  return { text: "—", color: COLORS.subtle };
}

function fmtNum(value: number | string, lang: ReportLanguage): string {
  return lang === "bn" ? toBanglaNumber(value) : String(value);
}

function formatEnglishDateShort(dateStr: string): string {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateStr;
  }
  const [y, m, d] = parts;
  if (m < 1 || m > 12) return dateStr;
  return `${d} ${EN_SHORT_MONTHS[m - 1]} ${y}`;
}

function fontSpec(size: number, weight: "400" | "500" | "600" | "700" = "400") {
  return `${weight} ${size}px ${FONT_FAMILY}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (!text) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && ctx.measureText(chars.join("") + "…").width > maxWidth) {
    chars.pop();
  }
  return chars.join("") + "…";
}

function getGeneratedTimestamp(lang: ReportLanguage): string {
  try {
    return new Date().toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", {
      timeZone: "Asia/Dhaka",
      day: "numeric",
      month: lang === "bn" ? "long" : "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

async function loadClubLogo(): Promise<HTMLImageElement | null> {
  if (typeof window === "undefined" || typeof Image === "undefined") {
    return null;
  }
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const timer = window.setTimeout(() => finish(null), 900);
    img.onload = () => {
      window.clearTimeout(timer);
      finish(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    img.src = CLUB_LOGO_PATH;
  });
}

class PdfPageBuilder {
  private readonly continuationTitle: string;
  private readonly lang: ReportLanguage;
  pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = MARGIN_TOP;

  constructor(continuationTitle: string, lang: ReportLanguage) {
    this.continuationTitle = continuationTitle;
    this.lang = lang;
    this.startPage(false);
  }

  private startPage(isContinuation: boolean) {
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error(
        this.lang === "bn"
          ? "PDF ক্যানভাস তৈরি করা যায়নি।"
          : "Could not initialize PDF canvas."
      );
    }

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Top emerald accent bar on every page
    ctx.fillStyle = COLORS.emerald;
    ctx.fillRect(0, 0, PAGE_W, 10);

    this.pages.push(canvas);
    this.ctx = ctx;

    if (isContinuation) {
      ctx.fillStyle = COLORS.muted;
      ctx.font = fontSpec(20, "600");
      ctx.textBaseline = "middle";
      ctx.fillText(this.continuationTitle, MARGIN_X, MARGIN_TOP + 12);

      ctx.strokeStyle = COLORS.borderLight;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, MARGIN_TOP + 34);
      ctx.lineTo(PAGE_W - MARGIN_X, MARGIN_TOP + 34);
      ctx.stroke();

      this.y = MARGIN_TOP + 52;
    } else {
      this.y = MARGIN_TOP;
    }
  }

  ensureSpace(heightNeeded: number, onNewPage?: () => void) {
    if (this.y + heightNeeded > PAGE_H - MARGIN_BOTTOM) {
      this.startPage(true);
      onNewPage?.();
    }
  }

  drawBanner(options: {
    title: string;
    subtitle: string;
    rightTitle: string;
    rightSubtitle: string;
    logo?: HTMLImageElement | null;
  }) {
    const bannerH = 136;
    const x = MARGIN_X;
    const y = this.y;

    drawRoundedRect(this.ctx, x, y, CONTENT_W, bannerH, 18);
    this.ctx.fillStyle = COLORS.emeraldDark;
    this.ctx.fill();

    this.ctx.save();
    drawRoundedRect(this.ctx, x, y, CONTENT_W, bannerH, 18);
    this.ctx.clip();
    this.ctx.fillStyle = COLORS.emerald;
    this.ctx.fillRect(x, y, 10, bannerH);
    this.ctx.restore();

    let textStartX = x + 32;
    if (options.logo) {
      const logoSize = 76;
      const logoX = x + 28;
      const logoY = y + (bannerH - logoSize) / 2;
      drawRoundedRect(this.ctx, logoX, logoY, logoSize, logoSize, 14);
      this.ctx.fillStyle = COLORS.white;
      this.ctx.fill();

      this.ctx.save();
      drawRoundedRect(this.ctx, logoX + 3, logoY + 3, logoSize - 6, logoSize - 6, 11);
      this.ctx.clip();
      this.ctx.drawImage(
        options.logo,
        logoX + 3,
        logoY + 3,
        logoSize - 6,
        logoSize - 6
      );
      this.ctx.restore();
      textStartX = logoX + logoSize + 20;
    }

    this.ctx.textBaseline = "top";
    this.ctx.fillStyle = COLORS.white;
    this.ctx.font = fontSpec(32, "700");
    this.ctx.fillText(
      fitText(this.ctx, options.title, CONTENT_W - (textStartX - x) - 290),
      textStartX,
      y + 28
    );

    this.ctx.fillStyle = "#a7f3d0";
    this.ctx.font = fontSpec(19, "500");
    this.ctx.fillText(
      fitText(this.ctx, options.subtitle, CONTENT_W - (textStartX - x) - 290),
      textStartX,
      y + 78
    );

    this.ctx.textAlign = "right";
    this.ctx.fillStyle = COLORS.white;
    this.ctx.font = fontSpec(24, "700");
    this.ctx.fillText(options.rightTitle, x + CONTENT_W - 28, y + 32);

    this.ctx.fillStyle = "#d1fae5";
    this.ctx.font = fontSpec(19, "500");
    this.ctx.fillText(options.rightSubtitle, x + CONTENT_W - 28, y + 72);
    this.ctx.textAlign = "left";

    this.y += bannerH + 22;
  }

  drawMetaStrip(items: string[]) {
    const stripH = 48;
    drawRoundedRect(this.ctx, MARGIN_X, this.y, CONTENT_W, stripH, 12);
    this.ctx.fillStyle = COLORS.emeraldSoft;
    this.ctx.fill();
    this.ctx.strokeStyle = COLORS.emeraldBorder;
    this.ctx.lineWidth = 1.5;
    this.ctx.stroke();

    this.ctx.fillStyle = COLORS.emeraldDark;
    this.ctx.font = fontSpec(20, "600");
    this.ctx.textBaseline = "middle";
    const joined = items.filter(Boolean).join("   ·   ");
    this.ctx.fillText(
      fitText(this.ctx, joined, CONTENT_W - 36),
      MARGIN_X + 18,
      this.y + stripH / 2
    );

    this.y += stripH + 22;
  }

  drawKpiRow(
    cards: Array<{ label: string; value: string; sub?: string; accent?: boolean }>
  ) {
    const gap = 16;
    const cardW = (CONTENT_W - gap * (cards.length - 1)) / cards.length;
    const cardH = 108;

    this.ensureSpace(cardH + 24);

    cards.forEach((card, i) => {
      const cx = MARGIN_X + i * (cardW + gap);
      const cy = this.y;

      drawRoundedRect(this.ctx, cx, cy, cardW, cardH, 14);
      this.ctx.fillStyle = COLORS.surface;
      this.ctx.fill();
      this.ctx.strokeStyle = COLORS.borderLight;
      this.ctx.lineWidth = 1.5;
      this.ctx.stroke();

      this.ctx.textBaseline = "top";
      this.ctx.fillStyle = COLORS.muted;
      this.ctx.font = fontSpec(18, "600");
      this.ctx.fillText(fitText(this.ctx, card.label, cardW - 28), cx + 16, cy + 16);

      this.ctx.fillStyle = card.accent ? COLORS.emerald : COLORS.text;
      this.ctx.font = fontSpec(28, "700");
      this.ctx.fillText(fitText(this.ctx, card.value, cardW - 28), cx + 16, cy + 44);

      if (card.sub) {
        this.ctx.fillStyle = COLORS.muted;
        this.ctx.font = fontSpec(16, "500");
        this.ctx.fillText(fitText(this.ctx, card.sub, cardW - 28), cx + 16, cy + 79);
      }
    });

    this.y += cardH + 26;
  }

  drawSectionTitle(title: string, rightNote?: string) {
    this.ensureSpace(44);
    this.ctx.textBaseline = "middle";
    this.ctx.fillStyle = COLORS.emerald;
    this.ctx.fillRect(MARGIN_X, this.y + 4, 6, 22);

    this.ctx.fillStyle = COLORS.text;
    this.ctx.font = fontSpec(24, "700");
    this.ctx.fillText(title, MARGIN_X + 16, this.y + 15);

    if (rightNote) {
      this.ctx.textAlign = "right";
      this.ctx.fillStyle = COLORS.muted;
      this.ctx.font = fontSpec(18, "500");
      this.ctx.fillText(rightNote, MARGIN_X + CONTENT_W, this.y + 15);
      this.ctx.textAlign = "left";
    }

    this.y += 42;
  }

  savePdf(filename: string) {
    const total = this.pages.length;
    const generatedDate = getGeneratedTimestamp(this.lang);
    const isBn = this.lang === "bn";

    this.pages.forEach((canvas, idx) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const footerY = PAGE_H - 48;
      ctx.strokeStyle = COLORS.borderLight;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, footerY - 16);
      ctx.lineTo(PAGE_W - MARGIN_X, footerY - 16);
      ctx.stroke();

      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.muted;
      ctx.font = fontSpec(17, "500");
      ctx.textAlign = "left";
      const footerLeft = isBn
        ? `রিজালুল-ফজর · JUST IKSS${generatedDate ? `   |   তৈরি: ${generatedDate}` : ""}`
        : `Rijalul-Fazr · JUST IKSS${generatedDate ? `   |   Generated: ${generatedDate}` : ""}`;
      ctx.fillText(footerLeft, MARGIN_X, footerY);

      ctx.textAlign = "right";
      const footerRight = isBn
        ? `পৃষ্ঠা ${toBanglaNumber(idx + 1)} / ${toBanglaNumber(total)}`
        : `Page ${idx + 1} / ${total}`;
      ctx.fillText(footerRight, PAGE_W - MARGIN_X, footerY);
      ctx.textAlign = "left";
    });

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "pt",
      format: "a4",
      compress: true,
    });
    const pdfW = doc.internal.pageSize.getWidth();
    const pdfH = doc.internal.pageSize.getHeight();

    this.pages.forEach((canvas, idx) => {
      if (idx > 0) doc.addPage();
      const imgData = canvas.toDataURL("image/jpeg", 0.94);
      doc.addImage(imgData, "JPEG", 0, 0, pdfW, pdfH, undefined, "FAST");
    });

    const bridge = typeof window !== "undefined" ? window.RfAndroidBridge : undefined;
    if (bridge?.saveBase64File) {
      const dataUri = doc.output("datauristring", { filename });
      const commaIdx = dataUri.indexOf(",");
      if (commaIdx > -1) {
        bridge.saveBase64File(dataUri.slice(commaIdx + 1), filename, "application/pdf");
        return;
      }
    }

    doc.save(filename);
  }
}

export async function downloadUserMonthlyPdfReport(
  analytics: AnalyticsApiResponse,
  options?: { userName?: string; lang?: ReportLanguage }
): Promise<void> {
  if (typeof document === "undefined") return;
  const lang: ReportLanguage = options?.lang ?? getSavedReportLanguage();
  const isBn = lang === "bn";

  const [, logo] = await Promise.all([
    document.fonts?.ready,
    loadClubLogo(),
  ]);

  const monthLabel = formatReportMonthLabel(analytics.month, lang);
  const builder = new PdfPageBuilder(
    isBn
      ? `রিজালুল-ফজর · ব্যক্তিগত মাসিক রিপোর্ট (${monthLabel})`
      : `Rijalul-Fazr · Personal Monthly Report (${monthLabel})`,
    lang
  );

  builder.drawBanner({
    title: isBn ? "রিজালুল-ফজর" : "Rijalul-Fazr",
    subtitle: "JUST Islamic Knowledge Seekers' Society (JUST IKSS)",
    rightTitle: isBn ? "ব্যক্তিগত মাসিক রিপোর্ট" : "Personal Monthly Report",
    rightSubtitle: monthLabel,
    logo,
  });

  const genderLabel = isBn
    ? analytics.gender === "female"
      ? "মহিলা"
      : "পুরুষ"
    : analytics.gender === "female"
      ? "Female"
      : "Male";
  builder.drawMetaStrip([
    options?.userName
      ? `${isBn ? "নাম" : "Member"}: ${options.userName}`
      : "",
    `${isBn ? "বিভাগ" : "Category"}: ${genderLabel}`,
    isBn
      ? `ফজর লক্ষ্য: ${fmtNum(analytics.fajrGoalDays, lang)} দিন`
      : `Fajr Goal: ${fmtNum(analytics.fajrGoalDays, lang)} days`,
  ]);

  builder.drawKpiRow([
    {
      label: isBn ? "মাসিক গড় স্কোর" : "Monthly Average",
      value: `${fmtNum(analytics.monthlyAveragePoints ?? 0, lang)}/${fmtNum(MAX_DAILY_POINTS, lang)}`,
      sub: isBn
        ? `দৈনিক গড় ${fmtNum(analytics.monthlyAveragePercent, lang)}%`
        : `${fmtNum(analytics.monthlyAveragePercent, lang)}% daily avg`,
      accent: true,
    },
    {
      label: isBn ? "মাসিক মোট পয়েন্ট" : "Total Monthly Points",
      value: fmtNum(analytics.monthlyTotalPoints ?? 0, lang),
      sub: isBn
        ? `কাজা: ${fmtNum(analytics.monthlyQazaCount ?? 0, lang)} ওয়াক্ত`
        : `Qaza: ${fmtNum(analytics.monthlyQazaCount ?? 0, lang)} waqts`,
    },
    {
      label: isBn ? "হিসাব রাখা দিন" : "Logged Days",
      value: isBn
        ? `${fmtNum(analytics.loggedDaysCount, lang)} দিন`
        : `${fmtNum(analytics.loggedDaysCount, lang)} days`,
      sub: isBn
        ? `পূর্ণ ৫/৫: ${fmtNum(analytics.fullDaysCount, lang)} দিন`
        : `Full 5/5: ${fmtNum(analytics.fullDaysCount, lang)} days`,
    },
    {
      label: isBn ? "ফজর ধারাবাহিকতা" : "Fajr Streak",
      value: isBn
        ? `টানা ${fmtNum(analytics.currentFajrStreak, lang)} দিন`
        : `${fmtNum(analytics.currentFajrStreak, lang)} days`,
      sub: isBn
        ? `সর্বোচ্চ: ${fmtNum(analytics.bestFajrStreak, lang)} দিন`
        : `Best: ${fmtNum(analytics.bestFajrStreak, lang)} days`,
    },
  ]);

  if (analytics.waqtStats && analytics.waqtStats.length > 0) {
    builder.drawSectionTitle(
      isBn ? "৫ ওয়াক্ত নামাজের সারসংক্ষেপ" : "5-Waqt Prayer Summary"
    );
    builder.drawKpiRow(
      analytics.waqtStats.map((w) => ({
        label: isBn ? w.labelBn : (WAQT_EN_LABELS[w.key] ?? w.labelBn),
        value: `${fmtNum(w.completionPercent, lang)}%`,
        sub:
          analytics.gender === "female"
            ? isBn
              ? `সময়মতো ${fmtNum(w.ontimePercent ?? w.completionPercent, lang)}%`
              : `On time ${fmtNum(w.ontimePercent ?? w.completionPercent, lang)}%`
            : isBn
              ? `জামাত ${fmtNum(w.jamatPercent, lang)}%`
              : `Jamat ${fmtNum(w.jamatPercent, lang)}%`,
        accent: w.completionPercent >= 80,
      }))
    );
  }

  const colWidths = [192, 96, 108, 108, 108, 108, 108, 92, 92, 92];
  const colHeaders = isBn
    ? ["তারিখ", "পয়েন্ট", "ফজর", "যোহর", "আসর", "মাগরিব", "ইশা", "কুরআন", "হাদীস", "নফল"]
    : ["Date", "Points", "Fajr", "Dhuhr", "Asr", "Maghrib", "Isha", "Quran", "Hadith", "Nafl"];
  const rowH = 38;
  const headerH = 42;

  const drawTableHeader = () => {
    const ctx = builder.ctx;
    drawRoundedRect(ctx, MARGIN_X, builder.y, CONTENT_W, headerH, 8);
    ctx.fillStyle = COLORS.emeraldDark;
    ctx.fill();

    ctx.fillStyle = COLORS.white;
    ctx.font = fontSpec(17, "700");
    ctx.textBaseline = "middle";

    let cx = MARGIN_X;
    colHeaders.forEach((label, idx) => {
      ctx.textAlign = idx === 0 ? "left" : "center";
      const tx = idx === 0 ? cx + 14 : cx + colWidths[idx] / 2;
      ctx.fillText(label, tx, builder.y + headerH / 2);
      cx += colWidths[idx];
    });
    ctx.textAlign = "left";
    builder.y += headerH + 4;
  };

  builder.drawSectionTitle(
    isBn ? "প্রতিদিনের নামাজ ও আমলের হিসাব" : "Daily Muhasabah Log",
    isBn
      ? `মোট ${fmtNum(analytics.days.length, lang)} দিন`
      : `Total ${fmtNum(analytics.days.length, lang)} days`
  );
  builder.ensureSpace(headerH + rowH);
  drawTableHeader();

  const visibleDays = analytics.days.filter(
    (d) => !analytics.todayStr || d.date <= analytics.todayStr
  );
  const rowsToPrint = visibleDays.length > 0 ? visibleDays : analytics.days;

  rowsToPrint.forEach((day, rowIdx) => {
    builder.ensureSpace(rowH + 4, () => {
      drawTableHeader();
    });

    const ctx = builder.ctx;
    const ry = builder.y;

    if (rowIdx % 2 === 1) {
      drawRoundedRect(ctx, MARGIN_X, ry, CONTENT_W, rowH, 6);
      ctx.fillStyle = COLORS.surface;
      ctx.fill();
    }

    ctx.strokeStyle = COLORS.borderLight;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, ry + rowH);
    ctx.lineTo(MARGIN_X + CONTENT_W, ry + rowH);
    ctx.stroke();

    const detail = analytics.dayDetails?.[day.date];
    const dateLabel = isBn
      ? formatBanglaDateHeader(day.date, analytics.todayStr).dateBn
      : formatEnglishDateShort(day.date);

    let cx = MARGIN_X;
    ctx.textBaseline = "middle";

    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(17, "600");
    ctx.fillText(fitText(ctx, dateLabel, colWidths[0] - 18), cx + 14, ry + rowH / 2);
    cx += colWidths[0];

    ctx.textAlign = "center";
    ctx.fillStyle = day.points > 0 ? COLORS.emerald : COLORS.subtle;
    ctx.font = fontSpec(17, "700");
    ctx.fillText(
      `${fmtNum(day.points, lang)}/${fmtNum(MAX_DAILY_POINTS, lang)}`,
      cx + colWidths[1] / 2,
      ry + rowH / 2
    );
    cx += colWidths[1];

    PRAYER_METADATA.forEach((prayer, pIdx) => {
      const st = formatPdfPrayerStatus(detail?.statuses?.[prayer.key], lang);
      ctx.fillStyle = st.color;
      ctx.font = fontSpec(16, st.text === "—" ? "400" : "600");
      ctx.fillText(st.text, cx + colWidths[2 + pIdx] / 2, ry + rowH / 2);
      cx += colWidths[2 + pIdx];
    });

    const extras = [
      Boolean(detail?.extras?.quran_recitation),
      Boolean(detail?.extras?.hadith_reading),
      Boolean(detail?.extras?.nafl_prayer),
    ];
    extras.forEach((done, eIdx) => {
      ctx.fillStyle = done ? COLORS.emerald : COLORS.subtle;
      ctx.font = fontSpec(18, done ? "700" : "400");
      ctx.fillText(done ? "✓" : "—", cx + colWidths[7 + eIdx] / 2, ry + rowH / 2);
      cx += colWidths[7 + eIdx];
    });

    ctx.textAlign = "left";
    builder.y += rowH;
  });

  builder.savePdf(`rijalul-fazr-report-${analytics.month}-${lang}.pdf`);
}

export async function downloadAdminMonthlyPdfReport(
  data: AdminOverviewResponse,
  users: AdminUserStat[],
  options?: { lang?: ReportLanguage }
): Promise<void> {
  if (typeof document === "undefined") return;
  const lang: ReportLanguage = options?.lang ?? getSavedReportLanguage();
  const isBn = lang === "bn";

  const [, logo] = await Promise.all([
    document.fonts?.ready,
    loadClubLogo(),
  ]);

  const monthLabel = formatReportMonthLabel(data.month, lang);
  const builder = new PdfPageBuilder(
    isBn
      ? `রিজালুল-ফজর · অ্যাডমিন মাসিক রিপোর্ট (${monthLabel})`
      : `Rijalul-Fazr · Monthly Admin Report (${monthLabel})`,
    lang
  );

  builder.drawBanner({
    title: isBn ? "রিজালুল-ফজর · অ্যাডমিন রিপোর্ট" : "Rijalul-Fazr · Admin Report",
    subtitle: "JUST Islamic Knowledge Seekers' Society (JUST IKSS)",
    rightTitle: monthLabel,
    rightSubtitle: isBn
      ? `তালিকাভুক্ত সদস্য: ${fmtNum(users.length, lang)} জন`
      : `Listed Members: ${fmtNum(users.length, lang)}`,
    logo,
  });

  builder.drawKpiRow([
    {
      label: isBn ? "মোট সদস্য" : "Total Members",
      value: isBn
        ? `${fmtNum(data.totalUsers, lang)} জন`
        : fmtNum(data.totalUsers, lang),
      sub: isBn
        ? `ভাই ${fmtNum(data.maleCount, lang)} · বোন ${fmtNum(data.femaleCount, lang)}`
        : `Brothers ${fmtNum(data.maleCount, lang)} · Sisters ${fmtNum(data.femaleCount, lang)}`,
    },
    {
      label: isBn ? "আজ সক্রিয়" : "Active Today",
      value: isBn
        ? `${fmtNum(data.activeTodayCount, lang)} জন`
        : fmtNum(data.activeTodayCount, lang),
      sub: isBn
        ? `ফজর আদায়: ${fmtNum(data.fajrDoneTodayCount, lang)} জন`
        : `Fajr done: ${fmtNum(data.fajrDoneTodayCount, lang)}`,
      accent: true,
    },
    {
      label: isBn ? "মাসিক গড় স্কোর" : "Monthly Avg Score",
      value: `${fmtNum(data.averageMonthPoints, lang)}/${fmtNum(MAX_DAILY_POINTS, lang)}`,
      sub: isBn
        ? `${fmtNum(data.averageMonthScore, lang)}% সামগ্রিক গড়`
        : `${fmtNum(data.averageMonthScore, lang)}% overall average`,
      accent: true,
    },
    {
      label: isBn ? "মোট পূর্ণ ৫/৫ দিন" : "Total Full 5/5 Days",
      value: isBn
        ? `${fmtNum(data.totalMonthFullDays, lang)} দিন`
        : `${fmtNum(data.totalMonthFullDays, lang)} days`,
      sub: isBn ? "চলতি মাসে সকল সদস্য" : "All members this month",
    },
  ]);

  if (data.orgWaqtStats && data.orgWaqtStats.length > 0) {
    builder.drawSectionTitle(
      isBn ? "সম্মিলিত ৫ ওয়াক্ত আদায় হার" : "Organization 5-Waqt Completion"
    );
    builder.drawKpiRow(
      data.orgWaqtStats.map((w) => ({
        label: isBn ? w.labelBn : (WAQT_EN_LABELS[w.key] ?? w.labelBn),
        value: `${fmtNum(w.completionPercent, lang)}%`,
        sub: isBn
          ? `জামাত ${fmtNum(w.jamatPercent, lang)}%`
          : `Jamat ${fmtNum(w.jamatPercent, lang)}%`,
        accent: w.completionPercent >= 75,
      }))
    );
  }

  const colWidths = [56, 300, 80, 108, 118, 108, 128, 108, 98];
  const colHeaders = isBn
    ? ["#", "নাম ও ইমেইল", "বিভাগ", "আজ", "মোট পয়েন্ট", "গড় (/৪৫)", "হিসাব / ৫/৫", "ফজর ধারা", "জামাত"]
    : ["#", "Name & Email", "Gender", "Today", "Total Pts", "Avg (/45)", "Logs / 5/5", "Fajr Streak", "Jamat"];
  const headerH = 42;
  const rowH = 54;

  const drawTableHeader = () => {
    const ctx = builder.ctx;
    drawRoundedRect(ctx, MARGIN_X, builder.y, CONTENT_W, headerH, 8);
    ctx.fillStyle = COLORS.emeraldDark;
    ctx.fill();

    ctx.fillStyle = COLORS.white;
    ctx.font = fontSpec(17, "700");
    ctx.textBaseline = "middle";

    let cx = MARGIN_X;
    colHeaders.forEach((label, idx) => {
      ctx.textAlign = idx === 1 ? "left" : "center";
      const tx = idx === 1 ? cx + 10 : cx + colWidths[idx] / 2;
      ctx.fillText(label, tx, builder.y + headerH / 2);
      cx += colWidths[idx];
    });
    ctx.textAlign = "left";
    builder.y += headerH + 4;
  };

  builder.drawSectionTitle(
    isBn ? "সদস্যদের মাসিক অগ্রগতি তালিকা" : "Member Performance Directory",
    isBn
      ? `মোট ${fmtNum(users.length, lang)} জন`
      : `Total ${fmtNum(users.length, lang)}`
  );
  builder.ensureSpace(headerH + rowH);
  drawTableHeader();

  users.forEach((user, idx) => {
    builder.ensureSpace(rowH + 4, () => {
      drawTableHeader();
    });

    const ctx = builder.ctx;
    const ry = builder.y;

    if (idx % 2 === 1) {
      drawRoundedRect(ctx, MARGIN_X, ry, CONTENT_W, rowH, 6);
      ctx.fillStyle = COLORS.surface;
      ctx.fill();
    }

    ctx.strokeStyle = COLORS.borderLight;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, ry + rowH);
    ctx.lineTo(MARGIN_X + CONTENT_W, ry + rowH);
    ctx.stroke();

    let cx = MARGIN_X;
    ctx.textBaseline = "middle";

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.muted;
    ctx.font = fontSpec(17, "700");
    ctx.fillText(fmtNum(idx + 1, lang), cx + colWidths[0] / 2, ry + rowH / 2);
    cx += colWidths[0];

    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(18, "700");
    ctx.fillText(
      fitText(ctx, user.full_name || (isBn ? "সদস্য" : "Member"), colWidths[1] - 18),
      cx + 10,
      ry + 18
    );
    ctx.fillStyle = COLORS.muted;
    ctx.font = fontSpec(15, "400");
    ctx.fillText(
      fitText(ctx, user.email || (isBn ? "ইমেইল নেই" : "No email"), colWidths[1] - 18),
      cx + 10,
      ry + 39
    );
    cx += colWidths[1];

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(16, "600");
    ctx.fillText(
      isBn
        ? user.gender === "female"
          ? "মহিলা"
          : "পুরুষ"
        : user.gender === "female"
          ? "Female"
          : "Male",
      cx + colWidths[2] / 2,
      ry + rowH / 2
    );
    cx += colWidths[2];

    ctx.fillStyle = user.todayPoints > 0 ? COLORS.emerald : COLORS.subtle;
    ctx.font = fontSpec(16, "700");
    ctx.fillText(
      `${fmtNum(user.todayCompletedCount, lang)}/${fmtNum(5, lang)} (${fmtNum(user.todayPoints, lang)})`,
      cx + colWidths[3] / 2,
      ry + rowH / 2
    );
    cx += colWidths[3];

    ctx.fillStyle = COLORS.emerald;
    ctx.font = fontSpec(18, "700");
    ctx.fillText(
      fmtNum(user.monthTotalPoints ?? 0, lang),
      cx + colWidths[4] / 2,
      ry + rowH / 2
    );
    cx += colWidths[4];

    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(16, "600");
    ctx.fillText(
      `${fmtNum(user.monthAveragePoints, lang)} (${fmtNum(user.monthAverageScore, lang)}%)`,
      cx + colWidths[5] / 2,
      ry + rowH / 2
    );
    cx += colWidths[5];

    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(16, "500");
    ctx.fillText(
      isBn
        ? `${fmtNum(user.monthLoggedDays, lang)} / ${fmtNum(user.monthFullDays, lang)} দিন`
        : `${fmtNum(user.monthLoggedDays, lang)} / ${fmtNum(user.monthFullDays, lang)} d`,
      cx + colWidths[6] / 2,
      ry + rowH / 2
    );
    cx += colWidths[6];

    ctx.fillStyle = user.currentFajrStreak > 0 ? COLORS.amber : COLORS.muted;
    ctx.font = fontSpec(16, "600");
    ctx.fillText(
      isBn
        ? `${fmtNum(user.currentFajrStreak, lang)} (সেরা ${fmtNum(user.bestFajrStreak, lang)})`
        : `${fmtNum(user.currentFajrStreak, lang)} (Best ${fmtNum(user.bestFajrStreak, lang)})`,
      cx + colWidths[7] / 2,
      ry + rowH / 2
    );
    cx += colWidths[7];

    ctx.fillStyle = COLORS.muted;
    ctx.font = fontSpec(16, "500");
    ctx.fillText(
      user.gender === "female"
        ? "—"
        : isBn
          ? `${fmtNum(user.monthJamatCount, lang)} ওয়াক্ত`
          : `${fmtNum(user.monthJamatCount, lang)} w`,
      cx + colWidths[8] / 2,
      ry + rowH / 2
    );

    ctx.textAlign = "left";
    builder.y += rowH;
  });

  builder.savePdf(`rijalul-fazr-users-${data.month}-${lang}.pdf`);
}
