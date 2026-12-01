# Fozor Campaigns — 4-Agent Parallel Work Contract

All 4 agents MUST obey the exact file ownership boundaries below. Never edit files owned by another agent or the shared foundation files (`src/types/amal.ts`, `src/lib/*`, `src/proxy.ts`, `supabase/schema.sql`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/dashboard/layout.tsx`).

## Shared Visual Theme (Muslim Bangla Style)
- Background: `#f5f3ec` (warm cream)
- Card: `.mb-card` or `bg-white border border-[#ebe6da] rounded-2xl shadow-[0_2px_10px_rgba(14,91,58,0.04)]`
- Header / Primary Green: `.islamic-pattern-bg` or `#0e5b3a`
- Soft Mint Icon Badge: `bg-[#e7f3ec] text-[#0e5b3a]`
- Primary Ink: `#1a241d`, Muted Ink: `#667068`
- Bangla numerals: always use `toBanglaNumber(...)` from `@/lib/scoring`.

## Shared Imports Available
- Types & constants: `src/types/amal.ts` (`PrayerName`, `PrayerStatus`, `Gender`, `UserProfile`, `DailyPrayerLog`, `MonthlyProgressAnalytics`, `PRAYER_METADATA`, `PRAYER_STATUS_LABELS`, `createEmptyPrayerLog`)
- Helpers: `src/lib/scoring.ts` (`calculatePrayerScore`, `countCompletedWaqts`, `toBanglaNumber`, `getLocalDateString`, `formatBanglaDateHeader`, `formatBanglaMonthYear`, `getSevenDayStrip`, `getHeatmapClassByCount`, `getStatusField`, `getSunnahField`, `getJamatField`, `isPrayerDone`)
- Server Supabase: `import { createClient } from "@/lib/supabase/server"`
- Browser Supabase: `import { createClient } from "@/lib/supabase/client"`
- Config check: `import { isSupabaseConfigured } from "@/lib/supabase/config"`

## Agent Ownership

### Agent 1: Antigravity (Lead + Auth + Shell) — DONE / INTEGRATION
- `supabase/schema.sql`, `src/types/amal.ts`, `src/lib/*`, `src/proxy.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/login/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/dashboard/layout.tsx`, `src/components/BottomNav.tsx`, `src/components/SetupBanner.tsx`

### Agent 2: OpenCode (`আজ` Tab — Daily 5-Waqt Prayer Tracker)
- ONLY edit/create:
  - `src/app/api/prayer-logs/route.ts`
  - `src/components/today/*`
  - `src/app/dashboard/page.tsx`

### Agent 3: Kilo CLI (`অগ্রগতি` Tab — Monthly Heatmap & 5-Waqt Analytics)
- ONLY edit/create:
  - `src/app/api/analytics/route.ts`
  - `src/components/progress/*`
  - `src/app/dashboard/progress/page.tsx`

### Agent 4: Freebuff (Landing `/` + `আমি` Profile Tab)
- ONLY edit/create:
  - `src/app/api/profile/route.ts`
  - `src/components/me/*`
  - `src/app/dashboard/me/page.tsx`
  - `src/app/page.tsx`
