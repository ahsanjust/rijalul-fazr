# রিজালুল-ফজর · Rijalul-Fazr

A Bangla-first, mobile-friendly **permanent daily Amal & *Muhasabah* tracker** built for members of **JUST Islamic Knowledge Seekers' Society (JUST IKSS)**. Alongside continuous year-round personal tracking, it periodically hosts **special community events and campaigns** (such as the 30-day Fajr Campaign or other seasonal initiatives).

---

## Core Idea & Philosophy

Rijalul-Fazr is designed around one primary habit-building goal: **helping members wake up for Fajr on time (within its waqt or in congregation) and maintain consistency across all five daily prayers**.

- **3 Clear Prayer States per Waqt**: Every prayer is recorded honestly in three clear categories (plus Sunnah):
  1. **জামাতে আদায় (In Jamat)** — Prayed within the waqt in congregation (highest priority & points).
  2. **সময়মতো আদায় (On Time / Within Waqt)** — Prayed solo within the valid waqt window.
  3. **কাজা আদায় (Qaza)** — Prayed after the waqt ended.
- **Fair Fajr Streak Policy**: Daily Fajr streaks ("টানা ৩ দিন ফজর", "৭ দিন ফজর", campaign beads, and leaderboard tie-breakers) count **only on-time or Jamat Fajr prayers**. If a member prays Fajr as **Qaza**, they still earn the Qaza points (`+5`) in their daily Muhasabah score, **but it does not count toward the Fajr streak**—keeping the streak focused on waking up within Fajr time.
- **Thoughtful Support for Sisters**: Female members do not have a Jamat requirement, so praying on time within the waqt awards full Fard points (`15` for Fajr, `3` for other waqts). During Shariah-excused days (`ওজর`, visible only on female profiles, with a 1-tap full-day toggle), they retain Fard-equivalent points (`15` / `3`) while their **Fajr streak stays paused (neither broken nor artificially incremented)**.

---

## Key Features

- **46-Point Daily Muhasabah**: Track 5 daily prayers (Jamat / On-time / Qaza + Sunnah, plus Witr `+1` in Isha waqt), Quran recitation, Hadith reading, Nafl prayers (Tahajjud, Ishraq, Duha, Awwabin, Tahiyyatul Wudu), and optional daily reflections.
- **Fajr-to-Fajr Day Boundary & Editable Past Days**: Each Amal day runs from **Jashore Fajr start time** until right before the next day's Fajr. **Previous days (yesterday and earlier dates) remain permanently editable**—they are never locked or sealed after Fajr—so members who forget to log on time can always select an earlier date (via the 7-day strip, date picker, or Progress calendar heatmap) and update their prayers, Witr, extra amals, custom amals, or notes. Only future dates are disallowed.

> **Developer & Agent Note (Important Policy):** Do **not** re-introduce a "sealed / read-only after Fajr" lock on past days. Both the UI (`/dashboard` and Progress heatmap) and `POST /api/prayer-logs` intentionally allow updating logs for today (`activeAmalDate`) as well as any past date (`>= 2020-01-01`). Future dates (`> activeAmalDate`) must remain rejected.
- **Live Jashore Prayer Clock**: Real-time astronomical prayer schedule (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha) calibrated for JUST Campus, Jashore with a live waqt countdown.
- **Built-in Readers & Personal Amals**: Read Surah Yasin, Al-Waqiah, and Al-Mulk, morning/evening Adhkar sets, and manage personal custom amals with local backup/restore.
- **Progress, Streaks & Leaderboard**: Track on-time/Jamat Fajr campaign streaks, monthly calendar heatmaps, 7-day score trends, category breakdowns, PDF weekly reports, and the privacy-masked community leaderboard.
- **Admin Dashboard**: Manage campaign duration, start dates, announcements, member statistics, and broadcast/direct notifications.
- **Installable PWA & Android Support**: Works seamlessly on mobile and desktop with offline draft protection.

---

## Daily Scoring Rubric (46 Points)

| Category | Breakdown | Max Points |
| --- | --- | --- |
| **Fajr** | Fard: Jamat (`15`) / On-time Solo (`10`) / Qaza (`5`) + Sunnah (`5`) | **20** |
| **Dhuhr, Asr, Maghrib** | Per waqt — Fard: Jamat (`3`) / On-time Solo (`2`) / Qaza (`1`) + Sunnah (`2`) (`5 × 3`) | **15** |
| **Isha (with Witr)** | Fard: Jamat (`3`) / On-time Solo (`2`) / Qaza (`1`) + Sunnah (`2`) + Witr (`1`) | **6** |
| **Extra Amals** | Quran (`2`) + Hadith (`2`) + Nafl (`1`) | **5** |
| **Total** | | **46** |

> **Note:** Female members earn full on-time Fard points (`15` for Fajr, `3` per other waqt) without needing Jamat. Shariah-excused (`ওজর`) waqts earn `15` (Fajr) and `3` (others) without Sunnah or Witr (`27/46`) and keep Fajr streaks paused.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router) · React 19 · TypeScript
- **Styling**: Tailwind CSS 4 · `Hind Siliguri` Bangla typography
- **Backend & Auth**: Supabase (Auth, Postgres, Row Level Security)
- **Hosting**: Vercel

---

## Project Structure

```text
src/
├── app/            # App Router pages (/, /login, /dashboard/*, /admin) & API routes
├── components/     # UI components (today, progress, me, admin, navigation)
├── data/           # Static datasets (Surahs, Adhkar sets, Fajr amals)
├── lib/            # Prayer times, 45-point scoring, campaign logic, Supabase helpers
└── types/          # Shared TypeScript interfaces & prayer metadata
supabase/
└── schema.sql      # Postgres schema, triggers, and RLS policies
tests/              # Node test runner unit tests
```

---

## Local Development (For Contributors)

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment**:
   Copy `.env.example` to `.env.local` and add the project's Supabase credentials (ask a maintainer for the shared development keys).

3. **Run the development server**:
   ```bash
   npm run dev
   ```

4. **Verify changes before opening a PR**:
   ```bash
   npm test
   npm run lint
   npm run build
   ```
