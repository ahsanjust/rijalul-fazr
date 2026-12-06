# DESIGN.md — Rijalul-Fazr · JUST IKSS

## 1. Objective

Rijalul-Fazr should feel like a considerate daily prayer journal, not a gamified dashboard or a promotional landing-page template. A user should immediately know the next prayer, what remains today, and where to see their history. The bar is a quiet, readable Bangla-first product where every visual choice helps with a real task, and authentic JUST IKSS photography provides the identity.

## 2. Product Context

- **What the product does:** Serves as the **permanent ("forever") daily Amal & Muhasabah tracker for JUST IKSS members** — tracking five daily prayers, sunnah, jamat, Quran/hadith/nafl worship, custom personal amals, and monthly consistency, while also supporting **periodic special events/campaigns** (such as the Fajr Campaign or other society initiatives when needed).
- **Who it's for:** Bangla-speaking JUST students recording worship on a phone throughout the day; admins maintain campaigns and member records on phones and desktops.
- **Adjacent patterns:** [Insight Timer's daily checklist](https://mobbin.com/screens/17c807f9-4fd0-4637-978c-bbe1af678947?utm_source=other&utm_medium=ai-assistant&utm_source_platform=mcp), [Happier Meditation's recurring-habit calendar](https://mobbin.com/screens/06212a71-ee34-4b4c-a6cc-5f310f73db22?utm_source=other&utm_medium=ai-assistant&utm_source_platform=mcp), and [Attio's task directory](https://mobbin.com/screens/33f14e4f-7f5f-4844-9d76-5dbd6ac20f8b?utm_source=other&utm_medium=ai-assistant&utm_source_platform=mcp). These are hierarchy references, not screenshots to copy.
- **Distant brand:** Gymshark's neon-dark habit cards and ClickUp's dense dashboard are rejected; the prayer journal needs calm, not decoration or enterprise overload.
- **Cultural register:** Sincere, private, useful. Bengali is the primary interface language. Arabic content is scripture, not decoration.

## 3. Visual Foundations

### 3a. Color

- **Light neutral scale:** `#F7F7F4` canvas, `#FFFFFF` surface, `#F1F3EF` surface-muted, `#DEE2DC` border, `#5E675F` secondary text, `#18211B` primary text.
- **Accent:** `#176049` evergreen, hover `#104631`; accent-soft `#E5EFEA`; white text on evergreen controls.
- **Dark:** `#141815` canvas, `#1D231E` surface, `#262E27` surface-muted, `#343D35` border, `#B2BEB4` secondary text, `#ECF1ED` primary text; `#91C5A6` accent with dark accent-ink.
- **Semantics:** success follows accent; warning `#8A4F0F`, danger `#A13D37` with lighter dark-theme counterparts. Each has a separate soft semantic background.
- **Usage rules:** accent carries actions, current navigation and progress. Text remains ink, not emerald everywhere. Warning/danger mean a condition, not decoration. No multi-color gradients, photo scrims, glass panels or patterned mosque backdrops.

### 3b. Typography

- **Face:** Hind Siliguri via `next/font`, Bengali and Latin subsets. Fallback: `system-ui, -apple-system, sans-serif`.
- **Scale:** 14px metadata, 16px body/controls, 20px section titles, 24–32px page titles, 44px only for large landing display.
- **Weight discipline:** regular body, medium labels and controls, semibold headings. Bold is for values, not every label.
- **Language:** generous Bangla line height; Arabic uses scalable 18–26px reading sizes and explicit RTL direction.

### 3c. Spacing & rhythm

- **Base unit:** 4px.
- **Scale:** 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64px.
- **Layout:** single-column on phones, task-weighted columns only on desktop; 1120px content width and wider admin workspace. No floating card strips or equal-sized chart-panel grids.

### 3d. Component seeds

- **Button:** primary, secondary, quiet and danger; 44px minimum target, 8px radius, common height and focus-visible behavior.
- **Surface:** meaningful bordered section rather than a generic shadow card. Radius 8px; shadow only on dialogs and floating UI.
- **Form fields:** programmatic labels, hint/error association, standard inputs and restrained 8px outlines.
- **Dialog:** shared native `dialog.showModal()` with labelled title and managed focus. Radius 16px on regular surfaces.
- **Iconography:** existing Lucide for meaningful actions. No emoji, decorative illustration substitute, ornamental rings or repeated mint icon-tile features.

## 4. Accessibility

- Body text contrast >=4.5:1; large text and essential UI boundaries >=3:1.
- One appropriate `h1` per route, semantic landmarks, skip link and logical tab order.
- Focus-visible ring on every interactive element; 44×44px targets for buttons, tabs, calendar cells, icon buttons and reader controls.
- Prayer status uses real radio groups. Quick actions use `aria-pressed`; disclosures expose `aria-expanded`/`aria-controls`; admin tabs use proper tab semantics and arrow-key navigation.
- Labels, instructions and errors are associated. Save/copy results use polite status regions; errors use alerts. The once-per-second clock is not live-announced.
- Shared dialogs contain focus, close with Escape, prevent background scroll and restore trigger focus.
- `lang="bn"` globally and `lang="ar" dir="rtl"` for Arabic. Selection/progress/meaning is never conveyed by color alone. Textual chart/heatmap equivalents and labelled progress bars are required.
- Reduced motion disables nonessential ping/pulse, scaling, scrolling and transitions. Audit at 320, 375/390, 768, 1280px and increased text sizing.

## 5. Voice & Tone

- **Register:** Plain, respectful Bangla; direct instructions without scolding or artificial celebration.
- **Sentence rhythm:** short, specific clauses. Bangla digits for familiar values. English only for real names and service/provider labels.
- **Words this brand uses:** আজকের আমল, নামাজ, অগ্রগতি, হিসাব, নিয়মাবলি, সংরক্ষণ.
- **Words this brand refuses:** seamlessly, unlock, elevate, journey, powerful, delight, level-up.
- **Address:** the individual user's আমল, তথ্য and অ্যাকাউন্ট. Describe actions by what they do, not technical internals.
- **Empty/error copy:** explain what is absent or failed, why it matters, and show one useful next action.

## 6. Implementation Practices

- **Tokens:** semantic CSS custom properties surfaced through Tailwind v4 `@theme inline`; light and dark use the same names. `rf_theme` retains system/light/dark behavior and pre-paint initialization.
- **Components:** minimal `src/components/ui/index.tsx` primitives for Button, PageHeader, Section, InlineNotice and DialogShell. No new framework, design-system or browser-test dependency.
- **Data boundary:** domain services, authentication, APIs, prayer scoring, cache/pending-log sequencing and Supabase logic remain outside presentation primitives. No server-only imports in client components.
- **Images:** original local JUST IKSS assets via `next/image`. Photos sit beside content or in an uncaptioned campus gallery, never under unreadable text scrims. No invented CSS, SVG or generated substitute imagery.
- **Charts:** semantic labels and meaningful, intentionally scrollable data regions at narrow widths. Focus on monthly heatmap rather than a KPI-card row.
- **Motion:** 150ms state transitions only; nonessential movement removed under `prefers-reduced-motion`.

## 7. Anti-Patterns

- **No mosque-photo hero scrims or geometric overlays.** Worship context does not justify unreadable visual noise on every route.
- **No glass pills or permanent blur chrome.** Navigation and notices should be stable, readable and conventional.
- **No generic KPI-card mosaic or panel-for-every-metric.** Summarize once, then foreground the most useful calendar and prayer list.
- **No repeated primary CTAs.** One task-level primary action; supporting actions are secondary or quiet.
- **No ornamental score rings, streak gamification or fake achievement copy.** Actual worship and saved data carry meaning.
- **No small fonts to fit a dense layout.** Reflow, group or scroll the data deliberately instead.
- **No added feature merely to fill an empty area.** Keep existing workflows and authentic JUST IKSS content.

## 8. Decision-Making

1. **Preserve worship, data and safety before styling.** Do not alter prayer/scoring rules, auth boundaries, cache correctness or destructive operations for appearance.
2. **Readable Bangla and access before density.** If content clips, wraps or becomes too small, reflow it; never reduce text to make a grid fit.
3. **One obvious next action before completeness.** Group secondary options without deleting them.
4. **Native interaction before custom approximation.** Use native dialog, inputs and proven existing helpers instead of a new library.
5. **Restraint before decoration.** The image, a border or accent only appears if it helps with hierarchy or meaning.
6. **Evidence before handoff.** Render real routes, test interactions and disclose configuration/auth limits instead of claiming full coverage from a successful build.

## 9. Workflow

1. Read this spec, data boundaries and current route/component responsibilities.
2. Plan hierarchy in plain Bangla: title, current state, key action, supporting details, error/empty states.
3. Select the appropriate existing Mobbin hierarchy pattern; do not clone source pixels or invent replacement assets.
4. Implement with semantic tokens and the smallest existing/shared primitive suitable for the job. Keep data handlers and server/client boundaries unchanged.
5. Test every changed route at phone and desktop widths, both themes and keyboard-only operation. Verify focus, labels, selected/disabled/empty/error states.
6. Run existing domain tests, lint and production build. Do not change domain assertions to accommodate appearance.
7. Compare real screenshots with the intended reference hierarchy, fix differences that harm clarity, and record what could not be verified.
8. Apply the anti-pattern pass before handoff.

### Structure of the current redesign

- **Home:** brand and role-aware destination; one introduction and primary CTA; authentic mosque photograph; concise daily score explanation; JUST gallery and footer.
- **Login/404:** single-column, instruction-first content and labelled actions/forms.
- **Today:** date and convenient week selection; textual completion summary; compact live schedule; grouped prayer/amal checklist; supporting announcements, custom checks, readers and notes.
- **Progress:** month navigation; one summary; dominant selectable heatmap and waqt display; trend/category/campaign/privacy-masked leaderboard supporting views.
- **Profile:** identity and compact lifetime summary; achievements as simple rows; profile/password/custom-amal/backup/install/theme/account groups.
- **Admin:** utility header, month/data controls, grouped overview, campaign/notification forms, scan-friendly responsive member directory and four accessible member-detail tabs.

### Decision Trace

1. **Decision:** Prioritize a daily checklist instead of a dashboard hero and score ring. **Reason:** the 90% user state is recording today. **Alternatives:** retain circular score/hero, use Calm rings. **Tradeoff:** less immediately decorative but lower cognitive load and clearer controls.
2. **Decision:** Evergreen remains the sole frequent accent. **Reason:** continuity with the existing JUST IKSS identity; neutral canvas and typography now do most of the work. **Alternatives:** gold everywhere, neon multi-hue habit cards, separate brand palette. **Tradeoff:** quieter but less ornamental status expression.
3. **Decision:** Native dialog for every modal family. **Reason:** consistent focus containment, Escape and restoration without a new dependency. **Alternatives:** preserve per-modal overlay boilerplate, add a UI library. **Tradeoff:** older browsers require review, while supported target browsers get less bespoke code.
4. **Decision:** Three member destinations instead of four. **Reason:** Home remains available through the brand link and mobile wordmark, so a fourth Home tab created ambiguity. **Alternatives:** keep four tabs, add a sidebar. **Tradeoff:** slight mental remapping from the older layout.
5. **Decision:** Intentional scrolling for dense month charts/grids on small screens. **Reason:** keep dates, point columns and hit areas readable instead of miniaturizing them. **Alternatives:** seven-day only, truncate labels, tiny full-month bars. **Tradeoff:** some data exploring requires an extra horizontal gesture, but page-level overflow stays controlled.
6. **Decision:** Preserve all workflows, including milestones, leaderboard, backup and admin controls. **Reason:** the user asked for cleaner, user-friendly design, not feature elimination. **Alternatives:** delete secondary functionality to imitate a minimal screenshot. **Tradeoff:** some pages remain longer, though their sections are quieter.
