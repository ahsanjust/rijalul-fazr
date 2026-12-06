# রিজালুল-ফজর · Rijalul-Fazr

A Bangla-first, mobile-friendly **permanent daily Amal & *Muhasabah* tracker** built for members of **JUST Islamic Knowledge Seekers' Society (JUST IKSS)**. Alongside continuous year-round personal tracking, it periodically hosts **special community events and campaigns** (such as the 30-day Fajr Campaign or other seasonal initiatives).

---

## Key Features

- **45-Point Daily Muhasabah**: Track 5 daily prayers (Fard, Sunnah, Jamat), Quran recitation, Hadith reading, Nafl prayers (Tahajjud, Ishraq, Duha, Awwabin), and optional daily reflections.
- **Fajr-to-Fajr Day Boundary**: Each Amal day runs from **Jashore Fajr start time** until right before the next day's Fajr. Once the next Fajr begins, the previous day's log locks automatically to preserve accountability.
- **Live Jashore Prayer Clock**: Real-time astronomical prayer schedule (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha) calibrated for JUST Campus, Jashore with a live waqt countdown.
- **Built-in Readers & Personal Amals**: Read Surah Yasin, Al-Waqiah, and Al-Mulk, morning/evening Adhkar sets, and manage personal custom amals with local backup/restore.
- **Progress, Streaks & Leaderboard**: Track Fajr campaign streaks, monthly calendar heatmaps, 7-day score trends, category breakdowns, and the community leaderboard (with privacy masking).
- **Admin Dashboard**: Manage campaign duration, start dates, announcements, member statistics, and broadcast/direct notifications.
- **Installable PWA**: Works seamlessly on mobile and desktop with offline draft protection.

---

## Daily Scoring Rubric (45 Points)

| Category | Breakdown | Max Points |
| --- | --- | --- |
| **Fajr** | Fard (`10`) + Sunnah (`5`) + Jamat (`5`) | **20** |
| **Dhuhr, Asr, Maghrib, Isha** | Fard (`3`) + Sunnah (`1`) + Jamat (`1`) per waqt (`5 × 4`) | **20** |
| **Extra Amals** | Quran (`2`) + Hadith (`2`) + Nafl (`1`) | **5** |
| **Total** | | **45** |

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
