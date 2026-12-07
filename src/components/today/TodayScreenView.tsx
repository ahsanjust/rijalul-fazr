"use client";

import { useCallback, useState, type ReactNode } from "react";
import type { PhaseKey } from "@/lib/prayerPhase";
import { bn } from "@/lib/i18n/todayBn";
import { CampaignStrip, type CampaignStripProps } from "./CampaignStrip";
import { cx } from "./cx";
import { DailyNote, type DailyNoteProps } from "./DailyNote";
import { DateStrip, type DateStripProps } from "./DateStrip";
import { DuaFooter } from "./DuaFooter";
import { ExtraAmalChips, type ExtraAmalChipsProps } from "./ExtraAmalChips";
import {
  ForbiddenTimesCard,
  type ForbiddenTimesCardProps,
} from "./ForbiddenTimesCard";
import { MyAmalRow, type MyAmalRowProps } from "./MyAmalRow";
import { NaflSheet, type NaflSheetProps } from "./NaflSheet";
import { ReaderSuggestionCard, type ReaderSuggestionCardProps } from "./ReaderSuggestionCard";
import { SealedBanner } from "./SealedBanner";
import { SectionTitle } from "./SectionTitle";
import { TodayToast, type TodayToastProps } from "./TodayToast";
import { WaqtList, type WaqtListProps } from "./WaqtList";

/**
 * Part 1 pieces arrive as slots so this shell never guesses their props. In the
 * page, fill them with <TodaySky/>, <TodayAppBar/>, <NowHero/>, <NowCard/>.
 */
export interface TodayScreenSlots {
  /** <TodaySky/>. Rendered absolutely behind the header band (inset: 0). */
  sky: ReactNode;
  /** <TodayAppBar/>. Used on every width unless `desktopTopBar` is given. */
  appBar: ReactNode;
  /** Optional date chip rendered in the mobile Sky Band above the greeting. */
  dateBar?: ReactNode;
  /** Optional desktop-only top bar (logo, tab pills, help, bell). */
  desktopTopBar?: ReactNode;
  /** <NowHero/> greeting line. Mobile/tablet only; desktop has its own heading. */
  hero?: ReactNode;
  /** <NowCard/> (or the sealed-day summary). Sits in the sky on mobile, in the sticky rail on desktop. */
  nowCard: ReactNode;
  /** The 3-tab BottomNav. Hidden from 1024px and while the note keyboard is open. */
  bottomNav?: ReactNode;
}

export interface TodayScreenViewProps {
  phase: PhaseKey;
  /** The viewed day is strictly read-only (kept false for editable past days). */
  sealed?: boolean;
  /** True when viewing a previous Amal day (shows editable past-day banner). */
  isPastDay?: boolean;
  /** Optional quick jump back to today when viewing a past day. */
  onBackToToday?: () => void;
  /** True from Isha start until the day ends; swaps the note row for the Muhasabah card. */
  showEndOfDay: boolean;
  slots: TodayScreenSlots;

  /** Desktop heading: Bangla and Hijri dates under "আজকের আমল" / "পূর্বের দিনের আমল". */
  heading: { titleBn?: string; dateBn: string; hijriBn: string };
  /** null / undefined when no campaign is active: nothing renders, nothing shifts. */
  campaign?: CampaignStripProps | null;
  dateStrip: DateStripProps;
  waqtList: WaqtListProps;
  forbiddenTimes?: ForbiddenTimesCardProps;
  extra: ExtraAmalChipsProps;
  nafl: NaflSheetProps;
  reader: ReaderSuggestionCardProps;
  myAmal: MyAmalRowProps;
  note: Omit<DailyNoteProps, "variant">;
  toast: TodayToastProps;
}

/**
 * Layout without duplicating the DOM:
 *
 *   < 1024px   one flex column. The two wrappers below use `display: contents`,
 *              so every section is a direct flex child and `order-*` interleaves
 *              them into the section-4 mobile order.
 *   >= 1024px  the wrappers become real boxes: a sticky 340px rail
 *              (NowCard, CampaignStrip, ReaderSuggestionCard) and a 680px main
 *              column, 32px apart, inside a 1100px container (1052px + 24px gutters).
 *
 * Mobile order (order-N): NowCard 0 · Campaign 1 · DateStrip 2 · Sealed 3 ·
 * Waqt list 4 · EndOfDay 5 · Extra 6 · Reader 7 · My amal 8 · Note row 9 · Dua 10
 */
export function TodayScreenView({
  phase,
  sealed = false,
  isPastDay = false,
  onBackToToday,
  showEndOfDay,
  slots,
  heading,
  campaign,
  dateStrip,
  waqtList,
  forbiddenTimes,
  extra,
  nafl,
  reader,
  myAmal,
  note,
  toast,
}: TodayScreenViewProps) {
  const [noteFocused, setNoteFocused] = useState(false);
  const { onFocusChange } = note;
  const handleNoteFocus = useCallback(
    (focused: boolean) => {
      setNoteFocused(focused);
      onFocusChange?.(focused);
    },
    [onFocusChange]
  );

  return (
    <div className="rf-page rf-today-scope" data-phase={phase}>
      {slots.desktopTopBar ? (
        <div className="sticky top-0 z-40 lg:hidden">{slots.appBar}</div>
      ) : null}

      {/* ── Sky band: greeting + countdown on mobile, full-width 280px on desktop ── */}
      <div className="relative isolate pb-[var(--rf-sky-overlap)] lg:min-h-[280px] lg:pb-0">
        <div className="absolute inset-0 -z-10">{slots.sky}</div>
        <div className="relative z-10">
          {slots.desktopTopBar ? (
            <div className="hidden lg:block">{slots.desktopTopBar}</div>
          ) : (
            <div className="px-[var(--rf-gutter)] lg:px-0">{slots.appBar}</div>
          )}
          {slots.dateBar ? (
            <div className="flex justify-center px-[var(--rf-gutter)] pt-4 lg:hidden">
              {slots.dateBar}
            </div>
          ) : null}
          {slots.hero ? (
            <div
              className={cx(
                "px-[var(--rf-gutter)] pb-3 lg:hidden",
                slots.dateBar ? "pt-3" : "pt-4"
              )}
            >
              {slots.hero}
            </div>
          ) : null}
        </div>
      </div>

      <main
        className={cx(
          "relative z-10 mx-auto flex w-full max-w-[640px] flex-col gap-6",
          "px-[var(--rf-gutter)] pb-[calc(64px+env(safe-area-inset-bottom,0px)+16px)]",
          // NowCard overlaps the lower 40px of the band; on desktop both columns
          // start 88px from the top (64px bar + 24px) and straddle the band edge.
          "-mt-[var(--rf-sky-overlap)]",
          "lg:grid lg:max-w-[1100px] lg:grid-cols-[340px_minmax(0,680px)] lg:items-start lg:justify-center lg:gap-x-8 lg:gap-y-0 lg:-mt-[192px] lg:pb-16"
        )}
      >
        {/* ── Left rail (sticky on desktop) ───────────────────────────────── */}
        <div className="contents lg:sticky lg:top-[88px] lg:flex lg:flex-col lg:gap-6">
          {slots.hero ? (
            <div className="hidden lg:block lg:px-1">{slots.hero}</div>
          ) : null}
          <div className="order-0">{slots.nowCard}</div>

          {campaign ? (
            <div className="order-1">
              <CampaignStrip {...campaign} />
            </div>
          ) : null}

          <div className="order-7">
            <ReaderSuggestionCard {...reader} />
          </div>
        </div>

        {/* ── Main column ─────────────────────────────────────────────────── */}
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          <header className="rf-sky-text order-first hidden lg:block">
            <h1 className="rf-display m-0 text-[28px] font-semibold leading-9">
              {heading.titleBn ?? bn.sections.desktopHeading}
            </h1>
            <p className="rf-sky-muted m-0 text-[14px] leading-[22px]">
              {heading.dateBn} · {heading.hijriBn}
            </p>
          </header>

          {/* lg:mb-14 pushes the section titles below the 280px sky edge. */}
          <div className="order-2 lg:mb-14">
            <DateStrip {...dateStrip} />
          </div>

          {sealed || isPastDay ? (
            <div className="order-3">
              <SealedBanner onBackToToday={onBackToToday} />
            </div>
          ) : null}

          <section className="order-4" aria-labelledby="today-waqt-title">
            <SectionTitle id="today-waqt-title">{bn.sections.fiveWaqt}</SectionTitle>
            <WaqtList {...waqtList} sealed={sealed} />
            {forbiddenTimes ? (
              <div className="mt-4">
                <ForbiddenTimesCard {...forbiddenTimes} isPastDay={isPastDay} />
              </div>
            ) : null}
          </section>

          <section className="order-6" aria-labelledby="today-extra-title">
            <SectionTitle id="today-extra-title">{bn.sections.extraAmal}</SectionTitle>
            <ExtraAmalChips {...extra} readOnly={sealed} />
          </section>

          <section className="order-8" aria-labelledby="today-myamal-title">
            <SectionTitle id="today-myamal-title">{bn.sections.myAmal}</SectionTitle>
            <MyAmalRow {...myAmal} readOnly={sealed} />
          </section>

          <div className={showEndOfDay ? "order-5 lg:order-9" : "order-9"}>
            <DailyNote
              {...note}
              readOnly={sealed || note.readOnly}
              variant={showEndOfDay ? "endOfDay" : "row"}
              onFocusChange={handleNoteFocus}
            />
          </div>

          {/* The Muhasabah card already ends with the same dua, so the page footer steps aside. */}
          {showEndOfDay ? null : (
            <div className="order-10">
              <DuaFooter />
            </div>
          )}
        </div>
      </main>

      <NaflSheet {...nafl} readOnly={sealed || nafl.readOnly} />

      {slots.bottomNav ? (
        <div className={cx("lg:hidden", noteFocused && "hidden")}>{slots.bottomNav}</div>
      ) : null}

      <TodayToast {...toast} />
    </div>
  );
}
