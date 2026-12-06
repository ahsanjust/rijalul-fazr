import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("every route header/navbar includes ThemeToggle for quick light/dark switching", () => {
  const headerOwners = [
    "src/app/page.tsx",
    "src/app/login/page.tsx",
    "src/components/BottomNav.tsx",
    "src/components/today/TodayAppBar.tsx",
    "src/components/today/TodayDesktopTopBar.tsx",
    "src/components/admin/AdminDashboardView.tsx",
  ];

  for (const relPath of headerOwners) {
    const content = readProjectFile(relPath);
    assert.match(
      content,
      /<ThemeToggle\b/,
      `${relPath} must render <ThemeToggle /> in its header/navbar`
    );
  }
});

test("dashboard shell unifies help, theme, and notification actions across tabs", () => {
  const bottomNav = readProjectFile("src/components/BottomNav.tsx");
  assert.match(bottomNav, /ScoringGuideModal/);
  assert.match(bottomNav, /হিসাব ও নিয়মাবলি/);
  assert.match(bottomNav, /export function DashboardBrand/);

  const todayAppBar = readProjectFile("src/components/today/TodayAppBar.tsx");
  assert.match(todayAppBar, /<DashboardBrand \/>/);
  assert.match(todayAppBar, /TodayMobileDateChip/);

  const adminView = readProjectFile("src/components/admin/AdminDashboardView.tsx");
  assert.match(adminView, /খোঁজ নিন/);
  assert.match(adminView, /prefillNotification=\{prefillNotif\}/);
});

test("hero mosque image stays lightweight (< 1.2 MB) with valid PNG signature", () => {
  const pngPath = path.join(ROOT, "public/images/ikss/central-mosque-blue-hour.png");
  const bytes = fs.readFileSync(pngPath);
  assert.equal(bytes[0], 0x89);
  assert.equal(bytes[1], 0x50);
  assert.equal(bytes[2], 0x4e);
  assert.equal(bytes[3], 0x47);
  assert.ok(bytes.length < 1_200_000, `Expected PNG < 1.2 MB, got ${bytes.length} bytes`);
});

test("service worker excludes downloads and assetlinks while proxy preserves apk query param", () => {
  const sw = readProjectFile("public/sw.js");
  assert.match(sw, /"\/downloads\/"/);
  assert.match(sw, /"\/\.well-known\/"/);

  const proxy = readProjectFile("src/proxy.ts");
  assert.match(proxy, /request\.nextUrl\.search/);
  assert.match(proxy, /searchParams\.get\("apk"\)/);
});

test("mobile layout prevents horizontal overflow on chart/calendar grids and root document", () => {
  const globalsCss = readProjectFile("src/app/globals.css");
  assert.match(globalsCss, /overflow-x:\s*clip/);

  const weeklyChart = readProjectFile("src/components/progress/v2/WeeklyChart.tsx");
  assert.match(weeklyChart, /min-w-0 flex-1 flex-col/);

  const heatmapCard = readProjectFile("src/components/progress/v2/HeatmapCard.tsx");
  assert.match(heatmapCard, /aspect-square min-h-0 min-w-0/);

  const todayHeader = readProjectFile("src/components/today/TodayHeader.tsx");
  assert.match(todayHeader, /min-h-\[46px\] min-w-0 flex-col/);
});
