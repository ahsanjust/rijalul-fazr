# Design QA — Rijalul-Fazr redesign

## Source and implementation

- **Source visual truth:** [Insight Timer daily checklist on Mobbin](https://mobbin.com/screens/17c807f9-4fd0-4637-978c-bbe1af678947?utm_source=other&utm_medium=ai-assistant&utm_source_platform=mcp), downloaded to `.gstack/browse-reports/redesign/screenshots/mobbin-insight-timer.webp`. Supporting recurring-habit and task-directory references are recorded in `DESIGN.md`.
- **Rendered implementation:** `http://localhost:3001` with gstack's browser, Next 16.4.6 development server from this workspace.
- **Primary viewport:** 390×844 CSS px, light theme. Additional evidence at 320×740, 375×812, 768×1024 and 1280×720.
- **Primary state:** unconfigured Supabase/local guest mode, daily prayer log with one local Fajr quick-complete during interaction testing. A missing configuration is visible as a collapsed disclosure; the campaign/notification API has no real user accounts or records.
- **Full-view comparison:** `.gstack/browse-reports/redesign/screenshots/daily-reference-comparison.png`, followed after the fix by `.gstack/browse-reports/redesign/screenshots/daily-reference-comparison-fixed.png`.
- **Focused comparison:** the first-screen daily context, next-prayer bar and checklist region in the same combined images. Both images retain their aspect ratios; the reference phone crop is not treated as a pixel-identical product frame. The prayer app has a shared site header and adds necessary prayer-time and Bangla/Hijri context, so this is a hierarchy adaptation, not a pixel clone.
- **Implementation screenshots:** `today-viewport-390.png` before the fix and `today-viewport-390-fixed.png` after. Home: `final-home-{mobile,tablet,desktop}.png`; daily desktop: `final-today-desktop.png`; scoring dialog: `final-scoring-dialog.png`; progress/admin: `progress-desktop.png`, `admin-desktop.png`, `admin-dark-390.png`.

## Findings

No actionable P0/P1/P2 visual mismatch remains in the accepted comparison.

- **P2, first pass — too little of the daily workflow fits the first phone screen.** The expanded setup instructions and large schedule competed for the first viewport.
  - Evidence: `daily-reference-comparison.png`.
  - Fix: setup is now a one-row disclosure; the next-prayer bar is compact and the five-waqt schedule is optionally expanded.
  - Post-fix evidence: `daily-reference-comparison-fixed.png`; checklist navigation and prayer section are visible sooner, though domain-specific additional prayer context still makes the header intentionally taller than the source.
- **Remaining adaptation:** the Mobbin reference has two generic habits versus this application's five prayers, live waqt, scoring, readers, custom and personal worship. It deliberately does not share their exact copy, category counts or content. Keeping those workflows is a product requirement, not a visual defect.
- **Follow-up polish (P3):** administrator form panels and secondary progress details retain simple bordered surfaces rather than completely bespoke table designs. They are consistent and readable; no core task is obscured. Future real-account QA may suggest density tuning with real member names and populated rows.

## Fidelity surfaces

- **Fonts/typography:** Hind Siliguri is self-hosted through `next/font` for Bengali/Latin. Body and controls are 16px, metadata is generally 14px, and headings use a restrained 24–32px scale. Base line height supports Bangla. No illegible decorative display type or external font dependency was added. Arabic remains explicitly RTL in reader dialogs. The implementation retains real Bangla digits and wraps content rather than shrinking it.
- **Spacing/layout:** flat 8px surfaces replace large shadow cards, glass and gradients. The mobile checklist follows a familiar top-to-bottom daily sequence; desktop uses task-weighted columns. Calendar/month charts use bounded intentional scroll regions rather than page overflow or unreadable targets. Section titles and touch sizes stay consistent.
- **Colors/tokens:** light neutral canvas, ink text and one evergreen accent dominate. Semantic CSS variables drive light/dark themes. Product chrome no longer depends on photo scrims, radial gold glows or geometric background patterns. Calendar and graph meaning includes numeric/text equivalents, not only color.
- **Image quality:** original JUST IKSS JPEG/PNG photography is used locally through `next/image`, including the mosque introduction and four-image campus gallery. Crops are valid, text is not laid over images, and no stock substitute, emoji, CSS illustration, handmade SVG icon or invented generated asset was added. Existing Lucide remains the icon library.
- **Copy/content:** the landing uses one concrete Bangla-first proposition. Daily points, next prayer and actions remain readable and specific. Auth modes provide instruction plus failure/success semantics. Empty states suggest a next step, and analytics has a real error/retry path.

## Interaction and technical evidence

- Quick Fajr completion changed from pending to ontime, `aria-pressed=true`, and the visible total changed from **০/৫ ওয়াক্ত · ০/৪৫ পয়েন্ট** to **১/৫ ওয়াক্ত · ১০/৪৫ পয়েন্ট**.
- Prayer status controls appear as real labelled radio groups; selected and current navigation is exposed programmatically. Notes/custom-amal/admin search fields have labels. Admin detail tabs have tab/tabpanel semantics and keyboard arrow navigation.
- Scoring dialog verified: native `dialog[open]`, focused close button, Escape closes, trigger `পয়েন্টের নিয়মাবলি` regains focus. Reader dialog opens and preserves Arabic `dir="rtl"`.
- Month switching retains the existing analytics fetch/cache behavior. Progress failure now has explicit retry and a retry counter, avoiding the old indefinite blank state.
- At 320×740 and the revised 390×844 layouts, `document.documentElement.scrollWidth > innerWidth` was `false`. Desktop progress/profile/admin checks also reported `overflow: false` where these routes were accessible.
- Dark screenshot confirms `data-theme=dark` applies the semantic `#141815` canvas. Keyboard dialog and tap-target behaviors were checked; `--min` target sizes are enforced globally.
- `npm test`: **35/35 pass**. `npm run lint`: **pass, zero warnings/errors in the final run**. `npm run build`: **pass**, including TypeScript and all existing routes.
- No runtime JavaScript error was found in the populated daily/reader checks and public pages. Later console errors were expected local no-configuration API responses: `POST /api/prayer-logs → 503` and profile/admin/analytics 500/503 responses. These paths cannot validate cloud persistence or real accounts without Supabase credentials; the setup instructions remain available as a disclosure.

## Coverage limits

- Authenticated member/admin production accounts were not available. Real admin data, role-switching, real account deletion, OAuth/password submission, real read-all notification updates and database persistence were not executed.
- The local API rejects saving without Supabase credentials. The immediate optimistic UI change and retry/error path were observed; that is not evidence of cloud storage.
- Profile's actual error/retry view and admin's its no-account/example state were rendered. Full profile and populated real-member directory interactions therefore require a configured, authorized test session for another pass.
- The arbitrary CSS `zoom=2` probe is not a valid text-only accessibility measurement and produced non-representative clipping. It was reset; the report does not claim 200% text-only zoom verification. Actual narrow-width layouts are verified at 320px and 390px.
- A stale first dev-server stylesheet was diagnosed and fixed by moving verification to a fresh server. Build/preview troubleshooting did not count as a visual QA iteration.

## Implementation checklist

- [x] Reset visual language using Mobbin-grounded task hierarchy and authentic JUST IKSS assets.
- [x] Rework all route shells, navigation, daily checklist, progress/profile/admin screens, forms and every modal family.
- [x] Preserve domain scoring, auth/storage and API contracts; no changes under `src/lib`, `src/types`, `src/app/api` or `supabase`.
- [x] Add labelled, keyboard-operable controls, shared accessible dialogs, reduced motion and semantic light/dark tokens.
- [x] Fix first-screen daily hierarchy and re-run the combined visual comparison at 390×844.
- [x] Pass domain tests, lint and production build; inspect real browser output and state limitations.

**final result: passed**
