"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Info, X } from "lucide-react";
import { bn, fmt } from "@/lib/i18n/progressBn";
import {
  getMalaLayout,
  getNextMilestone,
  isFajrDoneState,
  moveBeadFocus,
  summarizeMala,
  type BeadNavKey,
  type MalaBead,
  type MalaWindow,
} from "@/lib/progressHelpers";
import { Bead, BeadDefs, Tassel } from "./BeadGraphics";
import { Sheet } from "./Sheet";
import { useMilestoneBanner } from "./useMilestoneBanner";
import {
  hasPlayed,
  markPlayed,
  tapHaptic,
  usePrefersReducedMotion,
} from "./useProgressMotion";

export interface MalaHeroProps {
  window: MalaWindow;
  beads: MalaBead[];
  streak: number;
  bestStreak: number;
  isNewMember: boolean;
}

export function MalaHero({
  window: malaWindow,
  beads,
  streak,
  bestStreak,
  isNewMember,
}: MalaHeroProps) {
  const defsId = useId().replace(/:/g, "");
  const reduced = usePrefersReducedMotion();
  const [animateEntry] = useState(() => !hasPlayed("progress:mala"));

  useEffect(() => {
    if (!animateEntry) return;
    const t = window.setTimeout(() => markPlayed("progress:mala"), 800);
    return () => window.clearTimeout(t);
  }, [animateEntry]);

  const [legendOpen, setLegendOpen] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [focusIdx, setFocusIdx] = useState<number>(() =>
    Math.max(0, beads.length - 1)
  );
  const activeFocusIdx =
    beads.length > 0 ? Math.min(focusIdx, beads.length - 1) : 0;
  const malaWrapRef = useRef<HTMLDivElement>(null);

  const { milestone, dismiss } = useMilestoneBanner(streak);
  const layout = useMemo(() => getMalaLayout(beads.length), [beads.length]);
  const { fajrDays } = useMemo(() => summarizeMala(beads), [beads]);
  const nextMs = useMemo(() => getNextMilestone(streak), [streak]);

  // Close bead popover when tapping outside
  useEffect(() => {
    if (selectedIdx === null) return;
    const onDown = (e: PointerEvent) => {
      if (!malaWrapRef.current?.contains(e.target as Node)) {
        setSelectedIdx(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedIdx(null);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [selectedIdx]);

  const chipText =
    malaWindow.mode === "campaign" && malaWindow.campaign
      ? bn.hero.chipCampaign(malaWindow.campaign.title, malaWindow.campaign.dayNumber)
      : malaWindow.mode === "campaign-ended"
        ? bn.hero.chipEnded
        : bn.hero.chipRolling;

  const subLine =
    malaWindow.mode === "campaign" || malaWindow.mode === "campaign-ended"
      ? bn.hero.streakSubCampaign(bestStreak, fajrDays)
      : bn.hero.streakSub(bestStreak, fajrDays);

  const malaAria =
    malaWindow.mode === "rolling"
      ? bn.hero.malaLabel(fajrDays, streak)
      : bn.hero.malaLabelCampaign(fajrDays, streak);

  const selectedBead = selectedIdx !== null ? beads[selectedIdx] : null;
  const selectedPos = selectedIdx !== null ? layout.beads[selectedIdx] : null;

  const progressPct = nextMs
    ? Math.min(100, Math.max(4, Math.round((streak / nextMs.next) * 100)))
    : 100;

  return (
    <section aria-label={bn.hero.streakLabel} className="pg-hero">
      {/* Top row: mode chip + info legend trigger */}
      <div className="flex items-center justify-between gap-2">
        <span className="pg-hero-chip">{chipText}</span>
        <button
          type="button"
          onClick={() => setLegendOpen(true)}
          aria-label={bn.hero.legendButton}
          className="pg-hero-icon-btn"
        >
          <Info className="size-5" aria-hidden="true" />
        </button>
      </div>

      {/* Streak or New Member CTA */}
      {isNewMember ? (
        <div className="mt-4">
          <h2 className="rf-display m-0 text-[28px] leading-[36px] font-bold text-[var(--gold-300)]">
            {bn.hero.newMemberTitle}
          </h2>
          <p className="mt-1 text-[14px] text-[var(--pg-hero-text-soft)]">
            {bn.insights.text("start")}
          </p>
        </div>
      ) : (
        <div className="mt-3">
          <div className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="pg-hero-streak pg-num">{fmt.num(streak)}</span>
            <span className="rf-display text-[20px] leading-7 font-semibold text-white">
              {bn.hero.streakLabel}
            </span>
          </div>
          <p className="mt-1 text-[14px] leading-[22px] text-[var(--pg-hero-text-soft)]">
            {subLine}
          </p>
          {malaWindow.mode === "campaign-ended" && malaWindow.campaign ? (
            <p className="mt-0.5 text-[14px] font-semibold text-[var(--gold-300)]">
              {bn.hero.campaignEndedLine(
                fajrDays,
                beads.length || malaWindow.campaign.totalDays
              )}
            </p>
          ) : null}
        </div>
      )}

      {/* Serpentine Tasbih Mala SVG */}
      <div ref={malaWrapRef} className="pg-mala mt-5">
        <svg
          viewBox={`-16 -6 ${layout.width + 24} ${layout.height + 16}`}
          className="h-auto w-full"
          role="img"
          aria-label={malaAria}
        >
          <BeadDefs id={defsId} />

          {layout.threadPath ? (
            <>
              <path
                d={layout.threadPath}
                fill="none"
                stroke="var(--thread)"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
              {milestone !== null && !reduced ? (
                <path
                  d={layout.threadPath}
                  pathLength={100}
                  fill="none"
                  stroke="var(--gold-300)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  className="pg-shimmer"
                />
              ) : null}
            </>
          ) : null}

          {layout.beads[0] ? (
            <Tassel x={layout.beads[0].x} y={layout.beads[0].y} defsId={defsId} />
          ) : null}

          {layout.beads.map((pos, idx) => {
            const bead = beads[idx];
            if (!bead) return null;
            const isSelected = selectedIdx === idx;
            const delay =
              animateEntry && !reduced
                ? `${Math.min(680, idx * 24)}ms`
                : "0ms";

            return (
              <g
                key={bead.date}
                className={animateEntry && !reduced ? "pg-bead-in" : undefined}
                style={
                  animateEntry && !reduced
                    ? ({ ["--pg-delay" as string]: delay })
                    : undefined
                }
              >
                {isSelected ? (
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={15}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                ) : null}
                <Bead
                  state={bead.state}
                  cx={pos.x}
                  cy={pos.y}
                  r={12}
                  defsId={defsId}
                />
              </g>
            );
          })}
        </svg>

        {/* Accessible single-tab-stop hit layer with arrow navigation */}
        <div
          role="group"
          aria-label={malaAria}
          className="pointer-events-none absolute inset-0"
        >
          {layout.beads.map((pos, idx) => {
            const bead = beads[idx];
            if (!bead) return null;
            const vw = layout.width + 24;
            const vh = layout.height + 16;
            const leftPct = ((pos.x + 16) / vw) * 100;
            const topPct = ((pos.y + 6) / vh) * 100;

            return (
              <button
                key={bead.date}
                type="button"
                data-bead-idx={idx}
                tabIndex={idx === activeFocusIdx ? 0 : -1}
                aria-label={bn.beads.beadLabel(bead.date, bead.state)}
                aria-pressed={selectedIdx === idx}
                onClick={() => {
                  tapHaptic();
                  setFocusIdx(idx);
                  setSelectedIdx((curr) => (curr === idx ? null : idx));
                }}
                onKeyDown={(e) => {
                  const navKeys: BeadNavKey[] = [
                    "ArrowLeft",
                    "ArrowRight",
                    "ArrowUp",
                    "ArrowDown",
                    "Home",
                    "End",
                  ];
                  if (navKeys.includes(e.key as BeadNavKey)) {
                    e.preventDefault();
                    const nextIdx = moveBeadFocus(
                      idx,
                      e.key as BeadNavKey,
                      beads.length
                    );
                    setFocusIdx(nextIdx);
                    malaWrapRef.current
                      ?.querySelector<HTMLButtonElement>(
                        `[data-bead-idx="${nextIdx}"]`
                      )
                      ?.focus();
                  }
                }}
                className="pg-bead-hit pointer-events-auto min-h-0 min-w-0 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              />
            );
          })}
        </div>

        {/* Popover anchored above tapped bead */}
        {selectedBead && selectedPos ? (
          <div
            role="status"
            className="pg-pop"
            style={{
              left: `${Math.min(
                78,
                Math.max(22, ((selectedPos.x + 16) / (layout.width + 24)) * 100)
              )}%`,
              top: `${Math.max(
                0,
                ((selectedPos.y + 6) / (layout.height + 16)) * 100 - 16
              )}%`,
              transform: "translate(-50%, -100%)",
            }}
          >
            {bn.beads.popover(
              selectedBead.date,
              selectedBead.state,
              selectedBead.points
            )}
          </div>
        ) : null}
      </div>

      {/* Mini legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-[var(--pg-hero-text-soft)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block size-3 rounded-full border border-[var(--bead-full-ring)] bg-[var(--bead-full-mid)] shadow-[0_0_6px_var(--bead-full-mid)]"
            aria-hidden="true"
          />
          {bn.hero.miniLegend.full}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block size-3 rounded-full bg-[var(--bead-mid)]"
            aria-hidden="true"
          />
          {bn.hero.miniLegend.fard}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block size-3 rounded-full bg-[var(--bead-qaza-mid)]"
            aria-hidden="true"
          />
          {bn.hero.miniLegend.qaza}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block size-3 rounded-full border-[1.5px] border-[var(--bead-empty-stroke)] bg-[var(--bead-empty-fill)]"
            aria-hidden="true"
          />
          {bn.hero.miniLegend.open}
        </span>
      </div>

      {/* Dismissible milestone celebration banner */}
      {milestone !== null ? (
        <div className="pg-milestone-banner mt-4" role="status">
          <p className="m-0 flex-1">{bn.milestones.text[milestone]}</p>
          <button
            type="button"
            onClick={() => dismiss(milestone)}
            aria-label={bn.milestones.dismiss}
            className="grid size-10 shrink-0 place-items-center rounded-full text-white/80 hover:bg-white/10"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Next milestone progress or new-member CTA */}
      {isNewMember ? (
        <div className="mt-4">
          <Link href="/dashboard" className="pg-btn-gold w-full">
            {bn.hero.newMemberButton}
          </Link>
        </div>
      ) : (
        <div className="mt-4">
          <p className="m-0 text-[14px] leading-[22px] font-medium text-white">
            {nextMs
              ? bn.hero.nextMilestone(nextMs.next, nextMs.remaining)
              : bn.hero.allMilestonesDone}
          </p>
          {nextMs ? (
            <div className="pg-milestone-bar mt-2" aria-hidden="true">
              <span style={{ width: `${progressPct}%` }} />
            </div>
          ) : null}
        </div>
      )}

      {/* Bead Legend Sheet */}
      <Sheet
        id="bead-legend"
        open={legendOpen}
        onClose={() => setLegendOpen(false)}
        title={bn.beads.sheetTitle}
        closeLabel={bn.ledger.sheetClose}
      >
        <ul className="m-0 flex list-none flex-col gap-3 pt-2 p-0">
          {bn.beads.legendOrder.map((state) => (
            <li
              key={state}
              className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] px-3.5 py-2.5"
            >
              <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--hero-900)]">
                <svg width="28" height="28" viewBox="-16 -16 32 32" aria-hidden="true">
                  <BeadDefs id={`${defsId}-leg-${state}`} />
                  <Bead
                    state={state}
                    cx={0}
                    cy={0}
                    r={10}
                    defsId={`${defsId}-leg-${state}`}
                  />
                </svg>
              </div>
              <span className="text-[15px] leading-6 text-[var(--ink)]">
                {bn.beads.legend[state]}
              </span>
            </li>
          ))}
        </ul>
      </Sheet>
    </section>
  );
}

export { isFajrDoneState };
