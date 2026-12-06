import { jsPDF } from "jspdf";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import {
  formatBanglaDateHeader,
  formatBanglaMonthYear,
  toBanglaNumber,
} from "@/lib/scoring";
import {
  AdminOverviewResponse,
  AdminUserStat,
  MAX_DAILY_POINTS,
  PRAYER_METADATA,
  PrayerStatus,
} from "@/types/amal";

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

function getBanglaGeneratedTimestamp(): string {
  try {
    return new Date().toLocaleDateString("bn-BD", {
      timeZone: "Asia/Dhaka",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

class PdfPageBuilder {
  pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = MARGIN_TOP;

  constructor(private readonly continuationTitle: string) {
    this.startPage(false);
  }

  private startPage(isContinuation: boolean) {
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("PDF ক্যানভাস তৈরি করা যায়নি।");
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
  }) {
    const bannerH = 136;
    const x = MARGIN_X;
    const y = this.y;

    drawRoundedRect(this.ctx, x, y, CONTENT_W, bannerH, 18);
    this.ctx.fillStyle = COLORS.emeraldDark;
    this.ctx.fill();

    // Subtle right-side decorative accent glow
    drawRoundedRect(this.ctx, x + CONTENT_W - 14, y, 14, bannerH, 0);
    this.ctx.save();
    drawRoundedRect(this.ctx, x, y, CONTENT_W, bannerH, 18);
    this.ctx.clip();
    this.ctx.fillStyle = COLORS.emerald;
    this.ctx.fillRect(x, y, 10, bannerH);
    this.ctx.restore();

    this.ctx.textBaseline = "top";
    this.ctx.fillStyle = COLORS.white;
    this.ctx.font = fontSpec(34, "700");
    this.ctx.fillText(options.title, x + 32, y + 28);

    this.ctx.fillStyle = "#a7f3d0";
    this.ctx.font = fontSpec(20, "500");
    this.ctx.fillText(options.subtitle, x + 32, y + 78);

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
    const generatedDate = getBanglaGeneratedTimestamp();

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
      ctx.fillText(
        `রিজালুল-ফজর · JUST IKSS${generatedDate ? `   |   তৈরি: ${generatedDate}` : ""}`,
        MARGIN_X,
        footerY
      );

      ctx.textAlign = "right";
      ctx.fillText(
        `পৃষ্ঠা ${toBanglaNumber(idx + 1)} / ${toBanglaNumber(total)}`,
        PAGE_W - MARGIN_X,
        footerY
      );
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

    doc.save(filename);
  }
}

function formatStatusLabelBn(status: PrayerStatus | undefined): {
  text: string;
  color: string;
} {
  if (status === "ontime") return { text: "সময়মতো", color: COLORS.emerald };
  if (status === "qaza") return { text: "কাজা", color: COLORS.amber };
  if (status === "excused") return { text: "ওজর", color: COLORS.emeraldDark };
  return { text: "—", color: COLORS.subtle };
}

export async function downloadUserMonthlyPdfReport(
  analytics: AnalyticsApiResponse,
  options?: { userName?: string }
): Promise<void> {
  if (typeof document === "undefined") return;
  await document.fonts?.ready;

  const monthLabel = formatBanglaMonthYear(analytics.month);
  const builder = new PdfPageBuilder(
    `রিজালুল-ফজর · ব্যক্তিগত মাসিক রিপোর্ট (${monthLabel})`
  );

  builder.drawBanner({
    title: "রিজালুল-ফজর",
    subtitle: "JUST Islamic Knowledge Seekers' Society (JUST IKSS)",
    rightTitle: "ব্যক্তিগত মাসিক রিপোর্ট",
    rightSubtitle: monthLabel,
  });

  const genderLabel = analytics.gender === "female" ? "মহিলা" : "পুরুষ";
  builder.drawMetaStrip([
    options?.userName ? `নাম: ${options.userName}` : "",
    `বিভাগ: ${genderLabel}`,
    `ফজর লক্ষ্য: ${toBanglaNumber(analytics.fajrGoalDays)} দিন`,
  ]);

  builder.drawKpiRow([
    {
      label: "মাসিক গড় স্কোর",
      value: `${toBanglaNumber(analytics.monthlyAveragePoints ?? 0)}/${toBanglaNumber(MAX_DAILY_POINTS)}`,
      sub: `দৈনিক গড় ${toBanglaNumber(analytics.monthlyAveragePercent)}%`,
      accent: true,
    },
    {
      label: "মাসিক মোট পয়েন্ট",
      value: `${toBanglaNumber(analytics.monthlyTotalPoints ?? 0)}`,
      sub: `কাজা: ${toBanglaNumber(analytics.monthlyQazaCount ?? 0)} ওয়াক্ত`,
    },
    {
      label: "হিসাব রাখা দিন",
      value: `${toBanglaNumber(analytics.loggedDaysCount)} দিন`,
      sub: `পূর্ণ ৫/৫: ${toBanglaNumber(analytics.fullDaysCount)} দিন`,
    },
    {
      label: "ফজর ধারাবাহিকতা",
      value: `টানা ${toBanglaNumber(analytics.currentFajrStreak)} দিন`,
      sub: `সর্বোচ্চ: ${toBanglaNumber(analytics.bestFajrStreak)} দিন`,
    },
  ]);

  // 5-Waqt compact summary bar
  if (analytics.waqtStats && analytics.waqtStats.length > 0) {
    builder.drawSectionTitle("৫ ওয়াক্ত নামাজের সারসংক্ষেপ");
    builder.drawKpiRow(
      analytics.waqtStats.map((w) => ({
        label: w.labelBn,
        value: `${toBanglaNumber(w.completionPercent)}%`,
        sub:
          analytics.gender === "female"
            ? `সময়মতো ${toBanglaNumber(w.ontimePercent ?? w.completionPercent)}%`
            : `জামাত ${toBanglaNumber(w.jamatPercent)}%`,
        accent: w.completionPercent >= 80,
      }))
    );
  }

  // Daily breakdown table
  const colWidths = [192, 96, 108, 108, 108, 108, 108, 92, 92, 92];
  const colHeaders = [
    "তারিখ",
    "পয়েন্ট",
    "ফজর",
    "যোহর",
    "আসর",
    "মাগরিব",
    "ইশা",
    "কুরআন",
    "হাদীস",
    "নফল",
  ];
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
    "প্রতিদিনের নামাজ ও আমলের হিসাব",
    `মোট ${toBanglaNumber(analytics.days.length)} দিন`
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
    const dateLabel = formatBanglaDateHeader(day.date, analytics.todayStr).dateBn;

    let cx = MARGIN_X;
    ctx.textBaseline = "middle";

    // Date
    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(17, "600");
    ctx.fillText(fitText(ctx, dateLabel, colWidths[0] - 18), cx + 14, ry + rowH / 2);
    cx += colWidths[0];

    // Points
    ctx.textAlign = "center";
    ctx.fillStyle = day.points > 0 ? COLORS.emerald : COLORS.subtle;
    ctx.font = fontSpec(17, "700");
    ctx.fillText(
      `${toBanglaNumber(day.points)}/${toBanglaNumber(MAX_DAILY_POINTS)}`,
      cx + colWidths[1] / 2,
      ry + rowH / 2
    );
    cx += colWidths[1];

    // 5 prayers
    PRAYER_METADATA.forEach((prayer, pIdx) => {
      const st = formatStatusLabelBn(detail?.statuses?.[prayer.key]);
      ctx.fillStyle = st.color;
      ctx.font = fontSpec(16, st.text === "—" ? "400" : "600");
      ctx.fillText(st.text, cx + colWidths[2 + pIdx] / 2, ry + rowH / 2);
      cx += colWidths[2 + pIdx];
    });

    // Extras: Quran, Hadith, Nafl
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

  builder.savePdf(`rijalul-fazr-report-${analytics.month}.pdf`);
}

export async function downloadAdminMonthlyPdfReport(
  data: AdminOverviewResponse,
  users: AdminUserStat[]
): Promise<void> {
  if (typeof document === "undefined") return;
  await document.fonts?.ready;

  const monthLabel = formatBanglaMonthYear(data.month);
  const builder = new PdfPageBuilder(
    `রিজালুল-ফজর · অ্যাডমিন মাসিক রিপোর্ট (${monthLabel})`
  );

  builder.drawBanner({
    title: "রিজালুল-ফজর · অ্যাডমিন রিপোর্ট",
    subtitle: "JUST Islamic Knowledge Seekers' Society (JUST IKSS)",
    rightTitle: monthLabel,
    rightSubtitle: `তালিকাভুক্ত সদস্য: ${toBanglaNumber(users.length)} জন`,
  });

  builder.drawKpiRow([
    {
      label: "মোট সদস্য",
      value: `${toBanglaNumber(data.totalUsers)} জন`,
      sub: `ভাই ${toBanglaNumber(data.maleCount)} · বোন ${toBanglaNumber(data.femaleCount)}`,
    },
    {
      label: "আজ সক্রিয়",
      value: `${toBanglaNumber(data.activeTodayCount)} জন`,
      sub: `ফজর আদায়: ${toBanglaNumber(data.fajrDoneTodayCount)} জন`,
      accent: true,
    },
    {
      label: "মাসিক গড় স্কোর",
      value: `${toBanglaNumber(data.averageMonthPoints)}/${toBanglaNumber(MAX_DAILY_POINTS)}`,
      sub: `${toBanglaNumber(data.averageMonthScore)}% সামগ্রিক গড়`,
      accent: true,
    },
    {
      label: "মোট পূর্ণ ৫/৫ দিন",
      value: `${toBanglaNumber(data.totalMonthFullDays)} দিন`,
      sub: `চলতি মাসে সকল সদস্য`,
    },
  ]);

  if (data.orgWaqtStats && data.orgWaqtStats.length > 0) {
    builder.drawSectionTitle("সম্মিলিত ৫ ওয়াক্ত আদায় হার");
    builder.drawKpiRow(
      data.orgWaqtStats.map((w) => ({
        label: w.labelBn,
        value: `${toBanglaNumber(w.completionPercent)}%`,
        sub: `জামাত ${toBanglaNumber(w.jamatPercent)}%`,
        accent: w.completionPercent >= 75,
      }))
    );
  }

  // Member list table
  const colWidths = [56, 300, 80, 108, 118, 108, 128, 108, 98];
  const colHeaders = [
    "#",
    "নাম ও ইমেইল",
    "বিভাগ",
    "আজ",
    "মোট পয়েন্ট",
    "গড় (/৪৫)",
    "হিসাব / ৫/৫",
    "ফজর ধারা",
    "জামাত",
  ];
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
    "সদস্যদের মাসিক অগ্রগতি তালিকা",
    `মোট ${toBanglaNumber(users.length)} জন`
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

    // Rank #
    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.muted;
    ctx.font = fontSpec(17, "700");
    ctx.fillText(toBanglaNumber(idx + 1), cx + colWidths[0] / 2, ry + rowH / 2);
    cx += colWidths[0];

    // Name + Email
    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(18, "700");
    ctx.fillText(
      fitText(ctx, user.full_name || "সদস্য", colWidths[1] - 18),
      cx + 10,
      ry + 18
    );
    ctx.fillStyle = COLORS.muted;
    ctx.font = fontSpec(15, "400");
    ctx.fillText(
      fitText(ctx, user.email || "ইমেইল নেই", colWidths[1] - 18),
      cx + 10,
      ry + 39
    );
    cx += colWidths[1];

    // Gender
    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(16, "600");
    ctx.fillText(
      user.gender === "female" ? "মহিলা" : "পুরুষ",
      cx + colWidths[2] / 2,
      ry + rowH / 2
    );
    cx += colWidths[2];

    // Today
    ctx.fillStyle = user.todayPoints > 0 ? COLORS.emerald : COLORS.subtle;
    ctx.font = fontSpec(16, "700");
    ctx.fillText(
      `${toBanglaNumber(user.todayCompletedCount)}/৫ (${toBanglaNumber(user.todayPoints)})`,
      cx + colWidths[3] / 2,
      ry + rowH / 2
    );
    cx += colWidths[3];

    // Month total points
    ctx.fillStyle = COLORS.emerald;
    ctx.font = fontSpec(18, "700");
    ctx.fillText(
      toBanglaNumber(user.monthTotalPoints ?? 0),
      cx + colWidths[4] / 2,
      ry + rowH / 2
    );
    cx += colWidths[4];

    // Average
    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(16, "600");
    ctx.fillText(
      `${toBanglaNumber(user.monthAveragePoints)} (${toBanglaNumber(user.monthAverageScore)}%)`,
      cx + colWidths[5] / 2,
      ry + rowH / 2
    );
    cx += colWidths[5];

    // Logged / Full days
    ctx.fillStyle = COLORS.text;
    ctx.font = fontSpec(16, "500");
    ctx.fillText(
      `${toBanglaNumber(user.monthLoggedDays)} / ${toBanglaNumber(user.monthFullDays)} দিন`,
      cx + colWidths[6] / 2,
      ry + rowH / 2
    );
    cx += colWidths[6];

    // Fajr streak
    ctx.fillStyle = user.currentFajrStreak > 0 ? COLORS.amber : COLORS.muted;
    ctx.font = fontSpec(16, "600");
    ctx.fillText(
      `${toBanglaNumber(user.currentFajrStreak)} (সেরা ${toBanglaNumber(user.bestFajrStreak)})`,
      cx + colWidths[7] / 2,
      ry + rowH / 2
    );
    cx += colWidths[7];

    // Jamat
    ctx.fillStyle = COLORS.muted;
    ctx.font = fontSpec(16, "500");
    ctx.fillText(
      user.gender === "female" ? "—" : `${toBanglaNumber(user.monthJamatCount)} ওয়াক্ত`,
      cx + colWidths[8] / 2,
      ry + rowH / 2
    );

    ctx.textAlign = "left";
    builder.y += rowH;
  });

  builder.savePdf(`rijalul-fazr-users-${data.month}.pdf`);
}
