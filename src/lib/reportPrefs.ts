export type ReportLanguage = "bn" | "en";

const REPORT_LANG_KEY = "rf_report_lang";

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
