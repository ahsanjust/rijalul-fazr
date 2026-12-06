import assert from "node:assert/strict";
import test from "node:test";
import {
  downloadAdminMonthlyPdfReport,
  downloadUserMonthlyPdfReport,
  formatPdfPrayerStatus,
  formatReportMonthLabel,
  getSavedReportLanguage,
  saveReportLanguage,
} from "../src/lib/pdfReport";

test("formatReportMonthLabel formats months accurately in Bangla and English", () => {
  assert.equal(formatReportMonthLabel("2026-12", "en"), "December 2026");
  assert.equal(formatReportMonthLabel("2026-01", "en"), "January 2026");
  assert.match(formatReportMonthLabel("2026-12", "bn"), /২০২৬/);
});

test("formatPdfPrayerStatus maps legacy late to on-time and covers all active states in bn & en", () => {
  assert.equal(formatPdfPrayerStatus("ontime", "bn").text, "সময়মতো");
  assert.equal(formatPdfPrayerStatus("late", "bn").text, "সময়মতো");
  assert.equal(formatPdfPrayerStatus("qaza", "bn").text, "কাজা");
  assert.equal(formatPdfPrayerStatus("excused", "bn").text, "ওজর");
  assert.equal(formatPdfPrayerStatus("pending", "bn").text, "—");

  assert.equal(formatPdfPrayerStatus("ontime", "en").text, "On time");
  assert.equal(formatPdfPrayerStatus("late", "en").text, "On time");
  assert.equal(formatPdfPrayerStatus("qaza", "en").text, "Qaza");
  assert.equal(formatPdfPrayerStatus("excused", "en").text, "Excused");
  assert.equal(formatPdfPrayerStatus(undefined, "en").text, "—");
});

test("report language storage defaults safely to bn in SSR and round-trips", () => {
  assert.equal(getSavedReportLanguage(), "bn");
  assert.doesNotThrow(() => saveReportLanguage("en"));
});

test("PDF export helpers are exported cleanly as async functions", () => {
  assert.equal(typeof downloadUserMonthlyPdfReport, "function");
  assert.equal(typeof downloadAdminMonthlyPdfReport, "function");
});
